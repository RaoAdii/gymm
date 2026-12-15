import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { RenewSubscriptionDto } from './dto/renew-subscription.dto';
import {
  Member as PrismaMember,
  Plan as PrismaPlan,
  Prisma,
  Subscription as PrismaSubscription,
  SubscriptionStatus,
} from '@prisma/client';
import { Queue } from 'bullmq';
import { InvoicesService } from '../invoices/invoices.service';
import { SettingsService } from '../settings/settings.service';

type SettingsRecord = Record<string, unknown>;

function isRecord(value: unknown): value is SettingsRecord {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function localDateString(date: Date, timezone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const part = (type: string) => parts.find(item => item.type === type)?.value;
    return `${part('year')}-${part('month')}-${part('day')}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function dateOnly(value: Date | string, timezone: string): string {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) throw new BadRequestException('Invalid subscription date');
    return value.toISOString().slice(0, 10);
  }

  const date = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const parsed = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
      throw new BadRequestException('Invalid subscription date');
    }
    return date;
  }

  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) throw new BadRequestException('Invalid subscription date');
  return localDateString(parsed, timezone);
}

function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function safeAmount(value: unknown): number {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
}

type SubscriptionRecord = PrismaSubscription & {
  member?: PrismaMember | null;
  plan?: PrismaPlan | null;
};

export interface SimpleMember {
  id: number;
  code: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
}

export interface SimplePlan {
  id: number;
  name: string | null;
  code: string | null;
  amount: number;
  days: number | null;
}

export interface SubscriptionWithRelations {
  id: number;
  memberId: number;
  planId: number;
  startDate: Date;
  endDate: Date;
  status: SubscriptionStatus;
  autoRenew: boolean;
  subscriptionFee: number;
  renewedFromSubscriptionId: number | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  member?: {
    id: number;
    code: string | null;
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    phone: string | null;
  };
  plan?: {
    id: number;
    name: string | null;
    code: string | null;
    amount: number;
    days: number | null;
  };
  invoices?: Record<string, unknown>[];
}

export interface PaginationMeta {
  total: number;
  page: number;
  perPage: number;
  lastPage: number;
}

export interface SubscriptionFilterParams {
  memberId?: string;
  planId?: string;
  status?: string;
  startDate?: { from?: string; to?: string };
  endDate?: { from?: string; to?: string };
  autoRenew?: string;
  createdAt?: { from?: string; to?: string };
}

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    private prisma: PrismaService,
    private invoiceService: InvoicesService,
    @InjectQueue('subscriptions') private subscriptionsQueue: Queue,
    private readonly settingsService: SettingsService
  ) {}

  async create(dto: CreateSubscriptionDto, _userId: number): Promise<SubscriptionWithRelations> {
    // Verify member exists
    const member = await this.prisma.member.findUnique({
      where: { id: BigInt(dto.memberId) },
    });
    if (!member) {
      throw new NotFoundException(`Member with ID ${dto.memberId} not found`);
    }

    // Verify plan exists
    const plan = await this.prisma.plan.findUnique({
      where: { id: BigInt(dto.planId) },
    });
    if (!plan) {
      throw new NotFoundException(`Plan with ID ${dto.planId} not found`);
    }

    // Calculate subscription fee from plan
    const subscriptionFee = Number(plan.amount);

    // Check for existing active subscription for this member
    const existingSubscription = await this.prisma.subscription.findFirst({
      where: {
        memberId: BigInt(dto.memberId),
        status: { in: ['ONGOING', 'EXPIRING', 'UPCOMING'] },
        deletedAt: null,
      },
    });

    if (existingSubscription) {
      throw new ConflictException(
        `Member already has an active subscription (ID: ${existingSubscription.id})`
      );
    }

    // Determine initial status based on dates
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let status: SubscriptionStatus = SubscriptionStatus.UPCOMING;
    if (startDate <= today && endDate >= today) {
      status = SubscriptionStatus.ONGOING;
      const daysUntilEnd = Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (daysUntilEnd <= 7 && daysUntilEnd >= 0) {
        status = SubscriptionStatus.EXPIRING;
      }
    } else if (endDate < today) {
      status = SubscriptionStatus.EXPIRED;
    }

    const subscription = await this.prisma.subscription.create({
      data: {
        memberId: BigInt(dto.memberId),
        planId: BigInt(dto.planId),
        startDate: startDate,
        endDate: endDate,
        status: dto.status ?? status,
        autoRenew: dto.autoRenew ?? false,
        subscriptionFee: subscriptionFee,
      },
      include: { member: true, plan: true },
    });

    // Generate invoice for the subscription
    await this.invoiceService.create({ subscriptionId: Number(subscription.id) });

    return this.mapSubscription(subscription);
  }

  async findAll(params: {
    q?: string;
    page?: number;
    perPage?: number;
    sort?: string;
    trashed?: 'with' | 'only' | 'without';
    include?: string;
    filter?: SubscriptionFilterParams;
  }): Promise<{ data: SubscriptionWithRelations[]; meta: PaginationMeta }> {
    const {
      q,
      page = 1,
      perPage = 15,
      sort = 'createdAt:desc',
      trashed = 'without',
      include,
      filter = {},
    } = params;

    const where: Prisma.SubscriptionWhereInput = {};

    if (trashed === 'without') {
      where.deletedAt = null;
    } else if (trashed === 'only') {
      where.deletedAt = { not: null };
    }

    if (q) {
      where.OR = [
        { member: { firstName: { contains: q } } },
        { member: { lastName: { contains: q } } },
        { member: { email: { contains: q } } },
        { member: { code: { contains: q } } },
        { plan: { name: { contains: q } } },
        { member: { phone: { contains: q } } },
      ];
    }

    // Filters
    if (filter.memberId) {
      const memberId = Number(filter.memberId);
      if (!Number.isSafeInteger(memberId) || memberId < 1) {
        throw new BadRequestException('filter[memberId] must be a positive integer');
      }
      where.memberId = BigInt(memberId);
    }
    if (filter.planId) {
      const planId = Number(filter.planId);
      if (!Number.isSafeInteger(planId) || planId < 1) {
        throw new BadRequestException('filter[planId] must be a positive integer');
      }
      where.planId = BigInt(planId);
    }
    if (filter.status) {
      if (!Object.values(SubscriptionStatus).includes(filter.status as SubscriptionStatus)) {
        throw new BadRequestException('filter[status] is invalid');
      }
      where.status = filter.status as SubscriptionStatus;
    }
    if (filter.autoRenew !== undefined) where.autoRenew = filter.autoRenew === 'true';
    if (filter.startDate) {
      where.startDate = {};
      if (filter.startDate.from) where.startDate.gte = new Date(filter.startDate.from);
      if (filter.startDate.to) where.startDate.lte = new Date(filter.startDate.to);
    }
    if (filter.endDate) {
      where.endDate = {};
      if (filter.endDate.from) where.endDate.gte = new Date(filter.endDate.from);
      if (filter.endDate.to) where.endDate.lte = new Date(filter.endDate.to);
    }
    if (filter.createdAt) {
      where.createdAt = {};
      if (filter.createdAt.from) where.createdAt.gte = new Date(filter.createdAt.from);
      if (filter.createdAt.to) where.createdAt.lte = new Date(filter.createdAt.to);
    }

    // Include relations
    const includeRelations: Prisma.SubscriptionInclude = {};
    if (include?.includes('member')) {
      includeRelations.member = true;
    }
    if (include?.includes('plan')) {
      includeRelations.plan = true;
    }
    if (include?.includes('invoices')) {
      includeRelations.invoices = true;
    }

    // Sorting
    const orderBy: Prisma.SubscriptionOrderByWithRelationInput[] = [];
    sort.split(',').forEach(s => {
      const [field, direction] = s.split(':');
      const sortOrder = direction === 'desc' ? 'desc' : 'asc';
      switch (field) {
        case 'startDate':
          orderBy.push({ startDate: sortOrder });
          break;
        case 'endDate':
          orderBy.push({ endDate: sortOrder });
          break;
        case 'status':
          orderBy.push({ status: sortOrder });
          break;
        case 'createdAt':
          orderBy.push({ createdAt: sortOrder });
          break;
        case 'updatedAt':
          orderBy.push({ updatedAt: sortOrder });
          break;
      }
    });

    const [data, total] = await Promise.all([
      this.prisma.subscription.findMany({
        where,
        include: includeRelations,
        orderBy,
        skip: (page - 1) * perPage,
        take: Math.min(perPage, 100),
      }),
      this.prisma.subscription.count({ where }),
    ]);

    return {
      data: data.map(subscription => this.mapSubscription(subscription)),
      meta: {
        total,
        page,
        perPage,
        lastPage: Math.ceil(total / perPage),
      },
    };
  }

  async findOne(id: number, trashed = 'without'): Promise<SubscriptionWithRelations> {
    const where: Prisma.SubscriptionWhereInput = { id: BigInt(id) };
    if (trashed === 'without') where.deletedAt = null;
    else if (trashed === 'only') where.deletedAt = { not: null };

    const findResult = await this.prisma.subscription.findFirst({
      where,
      include: { member: true, plan: true, invoices: true },
    });

    if (!findResult) {
      throw new NotFoundException(`Subscription with ID ${id} not found`);
    }

    return this.mapSubscription(findResult);
  }

  async update(id: number, dto: UpdateSubscriptionDto): Promise<SubscriptionWithRelations> {
    await this.findOne(id);

    // Verify member exists if changing
    if (dto.memberId) {
      const member = await this.prisma.member.findUnique({
        where: { id: BigInt(dto.memberId) },
      });
      if (!member) {
        throw new NotFoundException(`Member with ID ${dto.memberId} not found`);
      }
    }

    // Verify plan exists if changing
    if (dto.planId) {
      const plan = await this.prisma.plan.findUnique({
        where: { id: BigInt(dto.planId) },
      });
      if (!plan) {
        throw new NotFoundException(`Plan with ID ${dto.planId} not found`);
      }
    }

    const data: Prisma.SubscriptionUpdateInput = {
      ...(dto.memberId === undefined ? {} : { member: { connect: { id: BigInt(dto.memberId) } } }),
      ...(dto.planId === undefined ? {} : { plan: { connect: { id: BigInt(dto.planId) } } }),
      ...(dto.startDate === undefined ? {} : { startDate: new Date(dto.startDate) }),
      ...(dto.endDate === undefined ? {} : { endDate: new Date(dto.endDate) }),
      ...(dto.autoRenew === undefined ? {} : { autoRenew: dto.autoRenew }),
      ...(dto.status === undefined ? {} : { status: dto.status }),
    };

    const subscription = await this.prisma.subscription.update({
      where: { id: BigInt(id) },
      data,
      include: { member: true, plan: true },
    });

    return this.mapSubscription(subscription);
  }

  async softDelete(id: number): Promise<SubscriptionWithRelations> {
    await this.findOne(id);
    const subscription = await this.prisma.subscription.update({
      where: { id: BigInt(id) },
      data: { deletedAt: new Date() },
    });
    return this.mapSubscription(subscription);
  }

  async restore(id: number): Promise<SubscriptionWithRelations> {
    const subscription = await this.prisma.subscription.findUnique({ where: { id: BigInt(id) } });
    if (!subscription || !subscription.deletedAt) {
      throw new NotFoundException(`Subscription with ID ${id} not found or not deleted`);
    }
    const restored = await this.prisma.subscription.update({
      where: { id: BigInt(id) },
      data: { deletedAt: null },
    });
    return this.mapSubscription(restored);
  }

  async forceDelete(id: number): Promise<void> {
    const subscription = await this.findOne(id, 'with');
    if (!subscription.deletedAt) {
      throw new ForbiddenException('Can only force delete soft-deleted subscriptions');
    }

    // Deletion protection: Cannot force delete if invoices exist
    const invoicesCount = await this.prisma.invoice.count({
      where: { subscriptionId: BigInt(id) },
    });

    if (invoicesCount > 0) {
      throw new ForbiddenException(
        `Cannot force delete subscription with ${invoicesCount} existing invoice(s)`
      );
    }

    await this.prisma.subscription.delete({ where: { id: BigInt(id) } });
  }

  async renew(
    id: number,
    dto: RenewSubscriptionDto
  ): Promise<{ subscription: SubscriptionWithRelations; invoice: Record<string, unknown> }> {
    const settings = await this.settingsService.get();
    const timezone = this.configuredTimezone(settings);
    const today = localDateString(new Date(), timezone);
    const expiringDays = this.configuredExpiringDays(settings);
    const invoiceData = dto.invoice ?? ({} as NonNullable<RenewSubscriptionDto['invoice']>);

    const result = await this.prisma.$transaction(async tx => {
      const subscription = await tx.subscription.findFirst({
        where: { id: BigInt(id), deletedAt: null },
      });
      if (!subscription) throw new NotFoundException(`Subscription with ID ${id} not found`);

      const hasRenewal = await tx.subscription.findFirst({
        where: { renewedFromSubscriptionId: subscription.id, deletedAt: null },
        select: { id: true },
      });
      if (hasRenewal) throw new ConflictException('Subscription already renewed');

      const oldStartDate = dateOnly(subscription.startDate, timezone);
      const oldEndDate = dateOnly(subscription.endDate, timezone);
      const eligibleStatuses: SubscriptionStatus[] = [
        SubscriptionStatus.ONGOING,
        SubscriptionStatus.EXPIRING,
        SubscriptionStatus.EXPIRED,
      ];
      const eligible =
        eligibleStatuses.includes(subscription.status) &&
        oldStartDate <= today &&
        oldEndDate <= addDays(today, expiringDays);
      if (!eligible) {
        throw new ConflictException('Subscription is not eligible for renewal');
      }

      const tomorrow = addDays(today, 1);
      const futureSubscription = await tx.subscription.findFirst({
        where: {
          memberId: subscription.memberId,
          deletedAt: null,
          startDate: { gte: new Date(`${tomorrow}T00:00:00.000Z`) },
        },
        select: { id: true },
      });
      if (futureSubscription) {
        throw new ConflictException('Member already has a future subscription');
      }

      const plan = await tx.plan.findFirst({
        where: { id: BigInt(dto.planId), deletedAt: null },
      });
      if (!plan) throw new NotFoundException(`Plan with ID ${dto.planId} not found`);

      const startDate = dateOnly(dto.startDate, timezone);
      const endDate = dto.endDate
        ? dateOnly(dto.endDate, timezone)
        : plan.days
          ? addDays(startDate, plan.days)
          : today;
      if (startDate <= oldEndDate || endDate < startDate) {
        throw new BadRequestException('Renewal dates are invalid');
      }

      const newSubscription = await tx.subscription.create({
        data: {
          memberId: subscription.memberId,
          planId: plan.id,
          startDate: new Date(`${startDate}T00:00:00.000Z`),
          endDate: new Date(`${endDate}T00:00:00.000Z`),
          status: startDate > today ? SubscriptionStatus.UPCOMING : SubscriptionStatus.ONGOING,
          autoRenew: dto.autoRenew ?? subscription.autoRenew,
          subscriptionFee: Number(plan.amount ?? 0),
          renewedFromSubscriptionId: subscription.id,
        },
      });

      if (oldEndDate < today) {
        await tx.subscription.update({
          where: { id: subscription.id },
          data: { status: SubscriptionStatus.RENEWED },
        });
      }

      const fee = Math.max(Math.round(safeAmount(plan.amount)), 0);
      const discountPercent = Math.min(
        Math.max(Math.trunc(safeAmount(invoiceData.discount)), 0),
        100
      );
      let discountAmount = Math.min(Math.max(safeAmount(invoiceData.discountAmount), 0), fee);
      if (discountPercent > 0 && discountAmount <= 0) {
        discountAmount = Math.round(((fee * discountPercent) / 100) * 100) / 100;
      }

      const paymentMethod =
        typeof invoiceData.paymentMethod === 'string'
          ? invoiceData.paymentMethod.trim() || null
          : null;
      const isOnline = ['online', 'stripe'].includes((paymentMethod ?? '').toLowerCase());
      const taxSettings = isRecord(settings.charges) ? settings.charges.taxes : undefined;
      const taxRate = Math.max(safeAmount(taxSettings), 0);
      const tax = Math.round((fee * taxRate) / 100);
      discountAmount = Math.round(Math.min(Math.max(discountAmount, 0), fee));
      const totalAmount = Math.max(fee + tax - discountAmount, 0);
      const paidAmount = isOnline
        ? 0
        : Math.min(Math.max(Math.round(safeAmount(invoiceData.paidAmount)), 0), totalAmount);
      const invoiceDate = dateOnly(invoiceData.date ?? startDate, timezone);
      const dueDate = dateOnly(invoiceData.dueDate ?? invoiceDate, timezone);
      const number =
        typeof invoiceData.number === 'string' && invoiceData.number.trim()
          ? invoiceData.number.trim()
          : await this.nextInvoiceNumber(tx, invoiceDate);

      const invoice = await tx.invoice.create({
        data: {
          number,
          subscriptionId: newSubscription.id,
          memberId: subscription.memberId,
          date: new Date(`${invoiceDate}T00:00:00.000Z`),
          dueDate: new Date(`${dueDate}T00:00:00.000Z`),
          paymentMethod,
          discount: discountPercent || null,
          discountAmount: discountAmount || null,
          discountNote: invoiceData.discountNote ?? null,
          paidAmount,
          subscriptionFee: fee,
          tax,
          totalAmount,
          dueAmount: Math.max(totalAmount - paidAmount, 0),
          status: 'ISSUED',
          issuedAt: new Date(),
        },
      });

      return { subscription: newSubscription, invoice };
    });

    const subscription = await this.prisma.subscription.findUnique({
      where: { id: result.subscription.id },
      include: { member: true, plan: true },
    });
    if (!subscription) throw new NotFoundException(`Subscription with ID ${id} not found`);

    return {
      subscription: this.mapSubscription(subscription),
      invoice: {
        ...result.invoice,
        id: Number(result.invoice.id),
        subscriptionId: Number(result.invoice.subscriptionId),
        memberId: Number(result.invoice.memberId),
        discount: result.invoice.discount === null ? null : Number(result.invoice.discount),
        tax: result.invoice.tax === null ? null : Number(result.invoice.tax),
        discountAmount:
          result.invoice.discountAmount === null ? null : Number(result.invoice.discountAmount),
        paidAmount: Number(result.invoice.paidAmount),
        totalAmount: Number(result.invoice.totalAmount),
        dueAmount: Number(result.invoice.dueAmount),
        subscriptionFee: Number(result.invoice.subscriptionFee),
      },
    };
  }

  private async nextInvoiceNumber(
    tx: Prisma.TransactionClient,
    invoiceDate: string
  ): Promise<string> {
    const prefix = `INV-${invoiceDate.slice(0, 4)}${invoiceDate.slice(5, 7)}-`;
    const previous = await tx.invoice.findFirst({
      where: { number: { startsWith: prefix } },
      orderBy: { number: 'desc' },
      select: { number: true },
    });
    const match = previous?.number.match(/-(\d+)$/);
    const next = match ? Number(match[1]) + 1 : 1;
    return `${prefix}${String(next).padStart(4, '0')}`;
  }

  // ==========================================
  // BullMQ Job: Mark Subscriptions Status
  // ==========================================

  async markSubscriptionsStatus(): Promise<{ updated: number; errors: number }> {
    this.logger.log('Starting daily subscription status update job');
    let updated = 0;
    let errors = 0;

    try {
      const settings = await this.settingsService.get();
      const timezone = this.configuredTimezone(settings);
      const today = localDateString(new Date(), timezone);
      const expiringThreshold = addDays(today, this.configuredExpiringDays(settings));
      const subscriptions = await this.prisma.subscription.findMany({
        where: { deletedAt: null },
        include: { renewals: { where: { deletedAt: null }, select: { id: true } } },
      });

      for (const subscription of subscriptions) {
        try {
          const startDate = dateOnly(subscription.startDate, timezone);
          const endDate = dateOnly(subscription.endDate, timezone);
          const hasRenewal = subscription.renewals.length > 0;
          let newStatus: SubscriptionStatus | undefined;

          if (
            endDate < today &&
            subscription.status !== SubscriptionStatus.EXPIRED &&
            subscription.status !== SubscriptionStatus.RENEWED &&
            !hasRenewal
          ) {
            newStatus = SubscriptionStatus.EXPIRED;
          } else if (
            endDate < today &&
            subscription.status !== SubscriptionStatus.RENEWED &&
            hasRenewal
          ) {
            newStatus = SubscriptionStatus.RENEWED;
          } else if (
            startDate > today &&
            subscription.status !== SubscriptionStatus.RENEWED &&
            subscription.status !== SubscriptionStatus.UPCOMING
          ) {
            newStatus = SubscriptionStatus.UPCOMING;
          } else if (
            startDate <= today &&
            endDate >= today &&
            endDate <= expiringThreshold &&
            subscription.status !== SubscriptionStatus.RENEWED &&
            subscription.status !== SubscriptionStatus.EXPIRING &&
            subscription.status !== SubscriptionStatus.EXPIRED
          ) {
            newStatus = SubscriptionStatus.EXPIRING;
          } else if (
            startDate <= today &&
            endDate > expiringThreshold &&
            subscription.status !== SubscriptionStatus.ONGOING &&
            subscription.status !== SubscriptionStatus.EXPIRED &&
            subscription.status !== SubscriptionStatus.RENEWED
          ) {
            newStatus = SubscriptionStatus.ONGOING;
          }

          if (newStatus && subscription.status !== newStatus) {
            await this.prisma.subscription.update({
              where: { id: subscription.id },
              data: { status: newStatus },
            });
            updated++;
            this.logger.log(
              `Updated subscription ${subscription.id} status: ${subscription.status} -> ${newStatus}`
            );
          }
        } catch (error: unknown) {
          errors++;
          const message = error instanceof Error ? error.message : 'Unknown error';
          this.logger.error(`Failed to update subscription ${subscription.id}: ${message}`);
        }
      }

      this.logger.log(
        `Daily subscription status update completed. Updated: ${updated}, Errors: ${errors}`
      );
      return { updated, errors };
    } catch (error) {
      this.logger.error(
        `Daily subscription status job failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
      throw error;
    }
  }

  private configuredTimezone(settings: SettingsRecord): string {
    const general = isRecord(settings.general) ? settings.general : {};
    const settingTimezone = general.timezone;
    const candidates = [
      typeof settingTimezone === 'string' ? settingTimezone.trim() : '',
      process.env.APP_TIMEZONE || '',
      'UTC',
    ];
    for (const timezone of candidates) {
      if (!timezone) continue;
      try {
        new Intl.DateTimeFormat('en', { timeZone: timezone });
        return timezone;
      } catch {
        // Continue through the configured fallbacks.
      }
    }
    return 'UTC';
  }

  private configuredExpiringDays(settings: SettingsRecord): number {
    const subscriptions = isRecord(settings.subscriptions) ? settings.subscriptions : {};
    const days = Number(subscriptions.expiring_days);
    return Number.isFinite(days) && days >= 1 ? Math.trunc(days) : 7;
  }

  // Queue the daily status update job
  async scheduleDailyStatusUpdate(): Promise<void> {
    const settings = await this.settingsService.get();
    await this.subscriptionsQueue.add(
      'mark-subscriptions-status',
      {},
      {
        jobId: 'daily-subscription-status',
        repeat: { pattern: '0 0 * * *', tz: this.configuredTimezone(settings) },
        removeOnComplete: 10,
        removeOnFail: 50,
      }
    );
    this.logger.log('Scheduled daily subscription status update job');
  }

  private mapSubscription(subscription: SubscriptionRecord): SubscriptionWithRelations {
    return {
      id: Number(subscription.id),
      memberId: Number(subscription.memberId),
      planId: Number(subscription.planId),
      startDate: subscription.startDate,
      endDate: subscription.endDate,
      status: subscription.status,
      autoRenew: subscription.autoRenew,
      subscriptionFee: Number(subscription.subscriptionFee),
      renewedFromSubscriptionId: subscription.renewedFromSubscriptionId
        ? Number(subscription.renewedFromSubscriptionId)
        : null,
      createdAt: subscription.createdAt,
      updatedAt: subscription.updatedAt,
      deletedAt: subscription.deletedAt,
      member: subscription.member
        ? {
            id: Number(subscription.member.id),
            code: subscription.member.code,
            firstName: subscription.member.firstName,
            lastName: subscription.member.lastName,
            email: subscription.member.email,
            phone: subscription.member.phone,
          }
        : undefined,
      plan: subscription.plan
        ? {
            id: Number(subscription.plan.id),
            name: subscription.plan.name,
            code: subscription.plan.code,
            amount: Number(subscription.plan.amount),
            days: subscription.plan.days,
          }
        : undefined,
    };
  }
}
