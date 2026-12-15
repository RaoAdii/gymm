import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { Prisma, Status } from '@prisma/client';

export interface PlanWithRelations {
  id: number;
  serviceId: number;
  name: string;
  code: string | null;
  description: string | null;
  days: number;
  amount: number;
  status: string;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  service?: { id: number; name: string };
  _count?: { subscriptions: number };
}

export interface PaginationMeta {
  total: number;
  page: number;
  perPage: number;
  lastPage: number;
}

export interface PlanFilterParams {
  name?: string;
  code?: string;
  serviceId?: string;
  status?: string;
  amount?: { from?: string; to?: string };
  createdAt?: { from?: string; to?: string };
}

@Injectable()
export class PlansService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreatePlanDto, _userId: number): Promise<PlanWithRelations> {
    // Verify service exists
    const service = await this.prisma.service.findUnique({
      where: { id: dto.serviceId },
    });
    if (!service) {
      throw new NotFoundException(`Service with ID ${dto.serviceId} not found`);
    }

    const aggregateResult = await this.prisma.plan.aggregate({
      where: { serviceId: dto.serviceId },
      _max: { sortOrder: true },
    });

    const newPlan = await this.prisma.plan.create({
      data: {
        ...dto,
        status: dto.status ?? 'ACTIVE',
        sortOrder: dto.sortOrder ?? (aggregateResult._max.sortOrder ?? 0) + 1,
      },
      include: { service: true },
    });

    return this.mapPlan(newPlan);
  }

  async findAll(params: {
    q?: string;
    page?: number;
    perPage?: number;
    sort?: string;
    trashed?: 'with' | 'only' | 'without';
    include?: string;
    filter?: PlanFilterParams;
  }): Promise<{ data: PlanWithRelations[]; meta: PaginationMeta }> {
    const {
      q,
      page = 1,
      perPage = 15,
      sort = 'sortOrder:asc',
      trashed = 'without',
      include,
      filter = {},
    } = params;

    const where: Prisma.PlanWhereInput = {};

    // Trashed handling
    if (trashed === 'without') {
      where.deletedAt = null;
    } else if (trashed === 'only') {
      where.deletedAt = { not: null };
    }

    // Search
    if (q) {
      where.OR = [
        { name: { contains: q } },
        { code: { contains: q } },
        { description: { contains: q } },
      ];
    }

    // Filters (case-sensitive for exact matches, case-insensitive for contains)
    if (filter.name) where.name = { contains: filter.name };
    if (filter.code) where.code = { contains: filter.code };
    if (filter.serviceId) where.serviceId = parseInt(filter.serviceId, 10);
    if (filter.status) where.status = filter.status as Status;
    if (filter.amount) {
      where.amount = {};
      if (filter.amount.from) where.amount.gte = parseFloat(filter.amount.from);
      if (filter.amount.to) where.amount.lte = parseFloat(filter.amount.to);
    }
    if (filter.createdAt) {
      where.createdAt = {};
      if (filter.createdAt.from) where.createdAt.gte = new Date(filter.createdAt.from);
      if (filter.createdAt.to) where.createdAt.lte = new Date(filter.createdAt.to);
    }

    // Include relations
    const includeRelations: Prisma.PlanInclude = {
      _count: { select: { subscriptions: true } },
    };
    if (include?.includes('service')) {
      includeRelations.service = true;
    }

    // Sorting
    const orderBy: Prisma.PlanOrderByWithRelationInput[] = [];
    sort.split(',').forEach(s => {
      const [field, direction] = s.split(':');
      if (
        field &&
        ['name', 'code', 'amount', 'days', 'sortOrder', 'createdAt', 'updatedAt'].includes(field)
      ) {
        orderBy.push({ [field]: direction === 'desc' ? 'desc' : 'asc' });
      }
    });

    const [data, total] = await Promise.all([
      this.prisma.plan.findMany({
        where,
        include: includeRelations,
        orderBy,
        skip: (page - 1) * perPage,
        take: Math.min(perPage, 100),
      }),
      this.prisma.plan.count({ where }),
    ]);

    return {
      data: data.map(this.mapPlan),
      meta: {
        total,
        page,
        perPage,
        lastPage: Math.ceil(total / perPage),
      },
    };
  }

  async findOne(id: number, trashed = 'without'): Promise<PlanWithRelations> {
    const where: Prisma.PlanWhereUniqueInput = { id };
    if (trashed === 'without') where.deletedAt = null;
    else if (trashed === 'only') where.deletedAt = { not: null };

    const plan = await this.prisma.plan.findFirst({
      where,
      include: {
        service: true,
        _count: { select: { subscriptions: true } },
      },
    });

    if (!plan) {
      throw new NotFoundException(`Plan with ID ${id} not found`);
    }

    return this.mapPlan(plan);
  }

  async update(id: number, dto: UpdatePlanDto): Promise<PlanWithRelations> {
    await this.findOne(id);

    // Verify service exists if changing
    if (dto.serviceId) {
      const service = await this.prisma.service.findUnique({
        where: { id: dto.serviceId },
      });
      if (!service) {
        throw new NotFoundException(`Service with ID ${dto.serviceId} not found`);
      }
    }

    const plan = await this.prisma.plan.update({
      where: { id },
      data: dto,
      include: { service: true },
    });

    return this.mapPlan(plan);
  }

  async softDelete(id: number): Promise<PlanWithRelations> {
    await this.findOne(id);
    const plan = await this.prisma.plan.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
    return this.mapPlan(plan);
  }

  async restore(id: number): Promise<PlanWithRelations> {
    const plan = await this.prisma.plan.findUnique({ where: { id } });
    if (!plan || !plan.deletedAt) {
      throw new NotFoundException(`Plan with ID ${id} not found or not deleted`);
    }
    const restored = await this.prisma.plan.update({
      where: { id },
      data: { deletedAt: null, status: 'ACTIVE' },
    });
    return this.mapPlan(restored);
  }

  async forceDelete(id: number): Promise<void> {
    const plan = await this.findOne(id, 'with');
    if (!plan.deletedAt) {
      throw new ForbiddenException('Can only force delete soft-deleted plans');
    }

    // Deletion protection: Cannot delete if subscriptions exist
    const subscriptionsCount = await this.prisma.subscription.count({
      where: { planId: id },
    });

    if (subscriptionsCount > 0) {
      throw new ForbiddenException(
        `Cannot force delete plan with ${subscriptionsCount} existing subscription(s)`
      );
    }

    await this.prisma.plan.delete({ where: { id } });
  }

  private mapPlan(plan: unknown): PlanWithRelations {
    const p = plan as Record<string, unknown>;
    return {
      id: Number(p.id),
      serviceId: Number(p.serviceId),
      name: String(p.name),
      code: (p.code as string) ?? null,
      description: (p.description as string) ?? null,
      days: Number(p.days),
      amount: Number(p.amount),
      status: String(p.status),
      sortOrder: Number(p.sortOrder),
      createdAt: p.createdAt as Date,
      updatedAt: p.updatedAt as Date,
      deletedAt: (p.deletedAt as Date) ?? null,
      service: p.service
        ? {
            id: Number((p.service as Record<string, unknown>).id),
            name: String((p.service as Record<string, unknown>).name),
          }
        : undefined,
      _count: p._count as { subscriptions: number } | undefined,
    };
  }
}
