import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { Prisma } from '@prisma/client';

export interface ServiceWithRelations {
  id: number;
  name: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
  status: string; // Computed from isActive
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  plans?: Array<{ id: number }>;
}

export interface PaginationMeta {
  total: number;
  page: number;
  perPage: number;
  lastPage: number;
}

export interface ServiceFilterParams {
  name?: string;
  isActive?: string;
  createdAt?: { from?: string; to?: string };
}

@Injectable()
export class ServicesService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateServiceDto, _userId: number): Promise<ServiceWithRelations> {
    const maxSortOrder = await this.prisma.service.aggregate({
      _max: { sortOrder: true },
    });

    const service = await this.prisma.service.create({
      data: {
        ...dto,
        isActive: dto.isActive ?? true,
        sortOrder: dto.sortOrder ?? (maxSortOrder._max.sortOrder ?? 0) + 1,
      },
    });

    return this.mapService(service);
  }

  async findAll(params: {
    q?: string;
    page?: number;
    perPage?: number;
    sort?: string;
    trashed?: 'with' | 'only' | 'without';
    include?: string;
    filter?: ServiceFilterParams;
  }): Promise<{ data: ServiceWithRelations[]; meta: PaginationMeta }> {
    const {
      q,
      page = 1,
      perPage = 15,
      sort = 'sortOrder:asc',
      trashed = 'without',
      include,
      filter = {},
    } = params;

    const where: Prisma.ServiceWhereInput = {};

    // Trashed handling
    if (trashed === 'without') {
      where.deletedAt = null;
    } else if (trashed === 'only') {
      where.deletedAt = { not: null };
    }

    // Search
    if (q) {
      where.OR = [{ name: { contains: q } }, { description: { contains: q } }];
    }

    // Filters
    if (filter.name) where.name = { contains: filter.name };
    if (filter.isActive !== undefined) where.isActive = filter.isActive === 'true';
    if (filter.createdAt) {
      where.createdAt = {};
      if (filter.createdAt.from) where.createdAt.gte = new Date(filter.createdAt.from);
      if (filter.createdAt.to) where.createdAt.lte = new Date(filter.createdAt.to);
    }

    // Include relations
    const includeRelations: Prisma.ServiceInclude = {};
    if (include?.includes('plans')) {
      includeRelations.plans = {
        where: trashed !== 'only' ? { deletedAt: null } : undefined,
      };
    }

    // Sorting
    const orderBy: Prisma.ServiceOrderByWithRelationInput[] = [];
    sort.split(',').forEach(s => {
      const [field, direction] = s.split(':');
      if (field && ['name', 'sortOrder', 'createdAt', 'updatedAt'].includes(field)) {
        orderBy.push({ [field]: direction === 'desc' ? 'desc' : 'asc' });
      }
    });

    const [data, total] = await Promise.all([
      this.prisma.service.findMany({
        where,
        include: includeRelations,
        orderBy,
        skip: (page - 1) * perPage,
        take: Math.min(perPage, 100),
      }),
      this.prisma.service.count({ where }),
    ]);

    return {
      data: data.map(this.mapService),
      meta: {
        total,
        page,
        perPage,
        lastPage: Math.ceil(total / perPage),
      },
    };
  }

  async findOne(id: number, trashed = 'without'): Promise<ServiceWithRelations> {
    const where: Prisma.ServiceWhereUniqueInput = { id };
    if (trashed === 'without') where.deletedAt = null;
    else if (trashed === 'only') where.deletedAt = { not: null };

    const service = await this.prisma.service.findFirst({
      where,
      include: { plans: { where: trashed !== 'only' ? { deletedAt: null } : undefined } },
    });

    if (!service) {
      throw new NotFoundException(`Service with ID ${id} not found`);
    }

    return this.mapService(service);
  }

  async update(id: number, dto: UpdateServiceDto): Promise<ServiceWithRelations> {
    await this.findOne(id);
    const service = await this.prisma.service.update({
      where: { id },
      data: dto,
    });
    return this.mapService(service);
  }

  async softDelete(id: number): Promise<ServiceWithRelations> {
    await this.findOne(id);
    const service = await this.prisma.service.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
    return this.mapService(service);
  }

  async restore(id: number): Promise<ServiceWithRelations> {
    const service = await this.prisma.service.findUnique({ where: { id } });
    if (!service || !service.deletedAt) {
      throw new NotFoundException(`Service with ID ${id} not found or not deleted`);
    }
    const restored = await this.prisma.service.update({
      where: { id },
      data: { deletedAt: null, isActive: true },
    });
    return this.mapService(restored);
  }

  async forceDelete(id: number): Promise<void> {
    const service = await this.findOne(id, 'with');
    if (!service.deletedAt) {
      throw new ForbiddenException('Can only force delete soft-deleted services');
    }

    // Check for related plans
    const plansCount = await this.prisma.plan.count({
      where: { serviceId: id },
    });

    if (plansCount > 0) {
      throw new ForbiddenException('Cannot force delete service with existing plans');
    }

    await this.prisma.service.delete({ where: { id } });
  }

  private mapService(service: unknown): ServiceWithRelations {
    const s = service as Record<string, unknown>;
    return {
      id: Number(s.id),
      name: String(s.name),
      description: (s.description as string) ?? null,
      isActive: Boolean(s.isActive),
      sortOrder: Number(s.sortOrder),
      status: s.isActive ? 'ACTIVE' : 'INACTIVE',
      createdAt: s.createdAt as Date,
      updatedAt: s.updatedAt as Date,
      deletedAt: (s.deletedAt as Date) ?? null,
      plans: (s.plans as Array<Record<string, unknown>>)?.map(p => ({ id: Number(p.id) })) ?? [],
    };
  }
}
