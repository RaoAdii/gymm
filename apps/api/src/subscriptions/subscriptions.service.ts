import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { RenewSubscriptionDto } from './dto/renew-subscription.dto';
import { Prisma, SubscriptionStatus } from '@prisma/client';
import { Queue } from 'bullmq';
import { InvoicesService } from '../invoices/invoices.service';
import { MemberWithRelations } from '../members/members.service';
import { PlanWithRelations } from '../plans/plans.service';

export interface SimpleMember {
  id: number;
  code: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
}

export interface SimplePlan {
  id: number;
  name: string;
  code: string | null;
  amount: number;
  days: number;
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
    code: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
  };
  plan?: {
    id: number;
    name: string;
    code: string | null;
    amount: number;
    days: number;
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
  ) {}

  async create(dto: CreateSubscriptionDto, _userId: number): Promise<SubscriptionWithRelations> {
    // Verify member exists
    const member = await this.prisma.member.findUnique({
      where: { id: dto.memberId },
    });
    if (!member) {
      throw new NotFoundException(`Member with ID ${dto.memberId} not found`);
    }

    // Verify plan exists
    const plan = await this.prisma.plan.findUnique({
      where: { id: dto.planId },
    });
    if (!plan) {
      throw new NotFoundException(`Plan with ID ${dto.planId} not found`);
    }

    // Calculate subscription fee from plan
    const subscriptionFee = Number(plan.amount);

    // Check for existing active subscription for this member
    const existingSubscription = await this.prisma.subscription.findFirst({
      where: {
        memberId: dto.memberId,
        status: { in: ['ONGOING', 'EXPIRING', 'UPCOMING'] },
        deletedAt: null,
      },
    });

    if (existingSubscription) {
      throw new ConflictException(
        `Member already has an active subscription (ID: ${existingSubscription.id})`,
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
        memberId: dto.memberId,
        planId: dto.planId,
        startDate: startDate,
        endDate: endDate,
        status: (dto.status as SubscriptionStatus) ?? status,
        autoRenew: dto.autoRenew ?? false,
        subscriptionFee: subscriptionFee,
      },
      include: { member: true, plan: true },
    });

    // Generate invoice for the subscription
    await this.generateInvoiceForSubscription(subscription);

    return this.mapSubscription(subscription as any);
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

    const where: any = {};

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
    if (filter.memberId) where.memberId = parseInt(filter.memberId, 10);
    if (filter.planId) where.planId = parseInt(filter.planId, 10);
    if (filter.status) where.status = filter.status;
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
    const includeRelations: any = {};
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
    const orderBy: any[] = [];
    sort.split(',').forEach((s) => {
      const [field, direction] = s.split(':');
      if (field && ['startDate', 'endDate', 'status', 'createdAt', 'updatedAt'].includes(field)) {
        orderBy.push({ [field]: direction === 'desc' ? 'desc' : 'asc' });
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
      data: data.map((s: any) => this.mapSubscription(s)),
      meta: {
        total,
        page,
        perPage,
        lastPage: Math.ceil(total / perPage),
      },
    };
  }

  async findOne(id: number, trashed = 'without'): Promise<SubscriptionWithRelations> {
    const where: any = { id };
    if (trashed === 'without') where.deletedAt = null;
    else if (trashed === 'only') where.deletedAt = { not: null };

    const findResult = await this.prisma.subscription.findFirst({
      where,
      include: { member: true, plan: true, invoices: true },
    });

    if (!findResult) {
      throw new NotFoundException(`Subscription with ID ${id} not found`);
    }

    return this.mapSubscription(findResult as any);
  }

  async update(id: number, dto: UpdateSubscriptionDto): Promise<SubscriptionWithRelations> {
    await this.findOne(id);

    // Verify member exists if changing
    if (dto.memberId) {
      const member = await this.prisma.member.findUnique({
        where: { id: dto.memberId },
      });
      if (!member) {
        throw new NotFoundException(`Member with ID ${dto.memberId} not found`);
      }
    }

    // Verify plan exists if changing
    if (dto.planId) {
      const plan = await this.prisma.plan.findUnique({
        where: { id: dto.planId },
      });
      if (!plan) {
        throw new NotFoundException(`Plan with ID ${dto.planId} not found`);
      }
    }

    const subscription = await this.prisma.subscription.update({
      where: { id },
      data: dto,
      include: { member: true, plan: true },
    });

    return this.mapSubscription(subscription as any);
  }

  async softDelete(id: number): Promise<SubscriptionWithRelations> {
    await this.findOne(id);
    const subscription = await this.prisma.subscription.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return this.mapSubscription(subscription as any);
  }

  async restore(id: number): Promise<SubscriptionWithRelations> {
    const subscription = await this.prisma.subscription.findUnique({ where: { id } });
    if (!subscription || !subscription.deletedAt) {
      throw new NotFoundException(`Subscription with ID ${id} not found or not deleted`);
    }
    const restored = await this.prisma.subscription.update({
      where: { id },
      data: { deletedAt: null },
    });
    return this.mapSubscription(restored as any);
  }

  async forceDelete(id: number): Promise<void> {
    const subscription = await this.findOne(id, 'with');
    if (!subscription.deletedAt) {
      throw new ForbiddenException('Can only force delete soft-deleted subscriptions');
    }

    // Deletion protection: Cannot force delete if invoices exist
    const invoicesCount = await this.prisma.invoice.count({
      where: { subscriptionId: id },
    );

    if (invoicesCount > 0) {
      throw new ForbiddenException(
        `Cannot force delete subscription with ${invoicesCount} existing invoice(s)`,
      );
    }

    await this.prisma.subscription.delete({ where: { id } });
  }

  async renew(id: number, dto: RenewSubscriptionDto): Promise<SubscriptionWithRelations> {
    const subscription = await this.findOne(id);

    if (subscription.status === 'RENEWED') {
      throw new ConflictException('Subscription already renewed');
    }

    // Create new subscription
    const newStartDate = new Date(subscription.endDate);
    newStartDate.setDate(newStartDate.getDate() + 1);

    const plan = await this.prisma.plan.findUnique({
      where: { id: subscription.planId },
    });

    const newEndDate = new Date(newStartDate);
    newEndDate.setDate(newEndDate.getDate() + (plan?.days || 30));

    const newSubscription = await this.prisma.subscription.create({
      data: {
        memberId: subscription.memberId,
        planId: subscription.planId,
        startDate: subscription.endDate,
        endDate: newEndDate,
        status: 'ONGOING',
        autoRenew: dto.autoRenew ?? subscription.autoRenew,
        subscriptionFee: subscription.subscriptionFee,
        renewedFromSubscriptionId: subscription.id,
      },
      include: { member: true, plan: true },
    });

    // Update old subscription status
    const updateResult = await this.prisma.subscription.update({
      where: { id: subscription.id },
      data: { status: 'RENEWED' },
    });

    // Generate invoice for new subscription
    await this.generateInvoiceForSubscription(newSubscription);

    return this.mapSubscription(newSubscription as any);
  }

  async generateInvoiceForSubscription(subscription: { id: number }): Promise<void> {
    // This will be implemented when invoices module is created
    this.logger.log(`Generating invoice for subscription ${subscription.id}`);
    // Placeholder - will be implemented in invoices module
  }

  // ==========================================
  // BullMQ Job: Mark Subscriptions Status
  // ==========================================

  async markSubscriptionsStatus(): Promise<{ updated: number; errors: number }> {
    this.logger.log('Starting daily subscription status update job');
    let updated = 0;
    let errors = 0;

    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      // Get all non-deleted, non-renewed subscriptions
      const subscriptions = await this.prisma.subscription.findMany({
        where: {
          deletedAt: null,
          status: { notIn: ['RENEWED'] },
        },
      });

      for (const subscription of subscriptions as Array<{ id: number; status: string }>) {
        try {
          const newStatus = this.calculateSubscriptionStatus(subscription, new Date());
          if (subscription.status !== newStatus) {
            await this.prisma.subscription.update({
              where: { id: subscription.id },
              data: { status: newStatus },
            });
            updated++;
            this.logger.log(`Updated subscription ${subscription.id} status: ${subscription.status} -> ${newStatus}`);

            // If status changed to EXPIRING, we might want to trigger notification
            if (newStatus === SubscriptionStatus.EXPIRING) {
              // TODO: Trigger notification job
            }
          }
        } catch (error: unknown) {
          errors++;
          const message = error instanceof Error ? error.message : 'Unknown error';
          this.logger.error(`Failed to update subscription ${subscription.id}: ${message}`);
        }
      }

      this.logger.log(`Daily subscription status update completed. Updated: ${updated}, Errors: ${errors}`);
      return { updated, errors };
    } catch (error) {
      this.logger.error(`Daily subscription status job failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      throw error;
    }
  }

  private calculateSubscriptionStatus(subscription: { startDate: Date | string; endDate: Date | string; status: string }, today: Date): SubscriptionStatus {
    const startDate = new Date(subscription.startDate);
    const endDate = new Date(subscription.endDate);
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    if (subscription.status === 'CANCELLED' || subscription.status === 'RENEWED') {
      return subscription.status as SubscriptionStatus;
    }

    if (startDate > today) {
      return SubscriptionStatus.UPCOMING;
    }

    if (endDate < today) {
      return SubscriptionStatus.EXPIRED;
    }

    const daysUntilEnd = Math.ceil((endDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (daysUntilEnd <= 7 && daysUntilEnd >= 0) {
      return SubscriptionStatus.EXPIRING;
    }

    return SubscriptionStatus.ONGOING;
  }

  // Queue the daily status update job
  async scheduleDailyStatusUpdate(): Promise<void> {
    await this.subscriptionsQueue.add(
      'mark-subscriptions-status',
      {},
      {
        repeat: { pattern: '0 0 * * *' }, // Daily at midnight
        removeOnComplete: 10,
        removeOnFail: 50,
      },
    );
    this.logger.log('Scheduled daily subscription status update job');
  }

  private mapSubscription(subscription: any): SubscriptionWithRelations {
    return {
      id: Number(subscription.id),
      memberId: Number(subscription.memberId),
      planId: Number(subscription.planId),
      startDate: subscription.startDate,
      endDate: subscription.endDate,
      status: subscription.status as SubscriptionStatus,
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