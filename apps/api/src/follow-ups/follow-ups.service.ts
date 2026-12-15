import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, FollowUpStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFollowUpDto } from './dto/create-follow-up.dto';
import { UpdateFollowUpDto } from './dto/update-follow-up.dto';

export interface FollowUpFilterParams {
  enquiry_id?: string | number;
  enquiryId?: string | number;
  user_id?: string | number;
  userId?: string | number;
  status?: string;
  schedule_date?: string;
  scheduleDate?: string;
  created_at?: { from?: string; to?: string };
  createdAt?: { from?: string; to?: string };
}

@Injectable()
export class FollowUpsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateFollowUpDto, userId: number) {
    const enquiryId = dto.enquiry_id ?? dto.enquiryId;
    const scheduleDate = dto.schedule_date ?? dto.scheduleDate;
    if (!enquiryId) throw new BadRequestException('enquiry_id is required');
    if (!scheduleDate) throw new BadRequestException('schedule_date is required');
    const enquiry = await this.prisma.enquiry.findFirst({
      where: { id: BigInt(enquiryId), deletedAt: null },
    });
    if (!enquiry) throw new NotFoundException(`Enquiry with ID ${enquiryId} not found`);

    const status = this.normalizeStatus(dto.status) ?? 'PENDING';
    const row = await this.prisma.followUp.create({
      data: {
        enquiryId: BigInt(enquiryId),
        userId: BigInt(dto.user_id ?? dto.userId ?? userId),
        scheduleDate: new Date(scheduleDate),
        method: this.normalizeMethod(dto.method),
        outcome: dto.outcome,
        status,
        completedAt: status === 'DONE' ? new Date() : null,
      },
    });
    await this.synchronizePipeline(BigInt(enquiryId));
    return this.map(row);
  }

  async findAll(params: {
    q?: string;
    page?: number;
    perPage?: number;
    sort?: string;
    trashed?: 'with' | 'only' | 'without';
    include?: string;
    filter?: FollowUpFilterParams;
  }) {
    const page = params.page && params.page > 0 ? params.page : 1;
    const perPage = params.perPage ? Math.min(params.perPage, 100) : 15;
    const trashed = params.trashed ?? 'without';
    const where: Prisma.FollowUpWhereInput = {};
    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };

    const filter = params.filter ?? {};
    for (const [key, value] of [
      ['enquiry', filter.enquiry_id ?? filter.enquiryId],
      ['user', filter.user_id ?? filter.userId],
    ] as const) {
      if (value !== undefined) {
        const id = Number(value);
        if (!Number.isSafeInteger(id) || id < 1) {
          throw new BadRequestException(`filter[${key}_id] must be a positive integer`);
        }
        if (key === 'enquiry') where.enquiryId = BigInt(id);
        else where.userId = BigInt(id);
      }
    }
    if (filter.status) {
      const status = this.normalizeStatus(filter.status);
      if (!status) throw new BadRequestException('filter[status] is invalid');
      where.status = status;
    }
    const schedule = filter.schedule_date ?? filter.scheduleDate;
    if (schedule) {
      const range = this.parseRange(schedule);
      where.scheduleDate = {};
      if (range.from) where.scheduleDate.gte = range.from;
      if (range.to) where.scheduleDate.lte = range.to;
    }
    const created = filter.created_at ?? filter.createdAt;
    if (created) {
      where.createdAt = {};
      if (created.from) where.createdAt.gte = new Date(created.from);
      if (created.to) where.createdAt.lte = new Date(created.to);
    }

    const include: Prisma.FollowUpInclude = {};
    const names = new Set(
      (params.include ?? '')
        .split(',')
        .map(v => v.trim())
        .filter(Boolean)
    );
    if (names.has('enquiry')) include.enquiry = true;
    if (names.has('user')) include.user = true;

    const orderBy = this.buildOrder(params.sort);
    const [rows, total] = await Promise.all([
      this.prisma.followUp.findMany({
        where,
        include,
        orderBy,
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.followUp.count({ where }),
    ]);
    return {
      data: rows.map(row => this.map(row)),
      meta: { total, page, perPage, lastPage: Math.ceil(total / perPage) },
    };
  }

  async findOne(id: number, trashed: 'with' | 'only' | 'without' = 'without') {
    const where: Prisma.FollowUpWhereInput = { id: BigInt(id) };
    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };
    const row = await this.prisma.followUp.findFirst({
      where,
      include: { enquiry: true, user: true },
    });
    if (!row) throw new NotFoundException(`Follow-up with ID ${id} not found`);
    return this.map(row);
  }

  async update(id: number, dto: UpdateFollowUpDto) {
    await this.findOne(id);
    const data: Prisma.FollowUpUpdateInput = {};
    if (dto.enquiry_id !== undefined || dto.enquiryId !== undefined) {
      const enquiryId = dto.enquiry_id ?? dto.enquiryId!;
      const enquiry = await this.prisma.enquiry.findFirst({
        where: { id: BigInt(enquiryId), deletedAt: null },
      });
      if (!enquiry) throw new NotFoundException(`Enquiry with ID ${enquiryId} not found`);
      data.enquiry = { connect: { id: BigInt(enquiryId) } };
    }
    if (dto.user_id !== undefined || dto.userId !== undefined) {
      data.user = { connect: { id: BigInt(dto.user_id ?? dto.userId!) } };
    }
    const scheduleDate = dto.schedule_date ?? dto.scheduleDate;
    if (scheduleDate !== undefined) data.scheduleDate = new Date(scheduleDate);
    if (dto.method !== undefined) data.method = this.normalizeMethod(dto.method);
    if (dto.outcome !== undefined) data.outcome = dto.outcome;
    if (dto.status !== undefined) {
      data.status = this.normalizeStatus(dto.status)!;
      data.completedAt = String(dto.status).toUpperCase() === 'DONE' ? new Date() : null;
    }

    const row = await this.prisma.followUp.update({ where: { id: BigInt(id) }, data });
    await this.synchronizePipeline(row.enquiryId);
    return this.map(row);
  }

  async softDelete(id: number) {
    const row = await this.findOne(id);
    const deleted = await this.prisma.followUp.update({
      where: { id: BigInt(id) },
      data: { deletedAt: new Date() },
    });
    await this.synchronizePipeline(deleted.enquiryId);
    return row;
  }

  async restore(id: number) {
    const row = await this.prisma.followUp.findUnique({ where: { id: BigInt(id) } });
    if (!row?.deletedAt) throw new NotFoundException('Follow-up not found or not deleted');
    const restored = await this.prisma.followUp.update({
      where: { id: BigInt(id) },
      data: { deletedAt: null },
    });
    await this.synchronizePipeline(restored.enquiryId);
    return this.map(restored);
  }

  async forceDelete(id: number) {
    const row = await this.prisma.followUp.findUnique({ where: { id: BigInt(id) } });
    if (!row?.deletedAt)
      throw new ForbiddenException('Can only force delete soft-deleted follow-ups');
    await this.prisma.followUp.delete({ where: { id: BigInt(id) } });
  }

  private async synchronizePipeline(enquiryId: bigint) {
    const enquiry = await this.prisma.enquiry.findUnique({ where: { id: enquiryId } });
    if (!enquiry || enquiry.status === 'MEMBER' || enquiry.status === 'LOST') return;
    const pending = await this.prisma.followUp.findFirst({
      where: { enquiryId, status: 'PENDING', deletedAt: null },
    });
    await this.prisma.enquiry.update({
      where: { id: enquiryId },
      data: { status: pending ? 'FOLLOW_UP_SCHEDULED' : 'LEAD' },
    });
  }

  private normalizeStatus(status?: string): FollowUpStatus | null {
    if (!status) return 'PENDING';
    const normalized = status.toUpperCase();
    if (normalized === 'PENDING' || normalized === 'DONE') return normalized as FollowUpStatus;
    return null;
  }

  private normalizeMethod(method: string): 'CALL' | 'EMAIL' | 'IN_PERSON' | 'WHATSAPP' | 'OTHER' {
    return method.toUpperCase() as 'CALL' | 'EMAIL' | 'IN_PERSON' | 'WHATSAPP' | 'OTHER';
  }

  private parseRange(value: string) {
    const [from, to] = value.split('..');
    return {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    };
  }

  private buildOrder(sort?: string): Prisma.FollowUpOrderByWithRelationInput[] {
    const out: Prisma.FollowUpOrderByWithRelationInput[] = [];
    for (const item of (sort || '-id').split(',').filter(Boolean)) {
      let field: string;
      let direction: 'asc' | 'desc';
      if (item.includes(':')) [field, direction] = item.split(':') as [string, 'asc' | 'desc'];
      else {
        direction = item.startsWith('-') ? 'desc' : 'asc';
        field = item.replace(/^[-+]/, '');
      }
      const allowed: Record<string, string> = {
        id: 'id',
        createdAt: 'createdAt',
        created_at: 'createdAt',
        scheduleDate: 'scheduleDate',
        schedule_date: 'scheduleDate',
      };
      const prismaField = allowed[field];
      if (prismaField)
        out.push({
          [prismaField]: direction === 'desc' ? 'desc' : 'asc',
        } as Prisma.FollowUpOrderByWithRelationInput);
    }
    return out.length ? out : [{ id: 'desc' }];
  }

  private map(row: Record<string, unknown>) {
    const id = BigInt(row.id as bigint);
    const enquiryId = BigInt(row.enquiryId as bigint);
    const userId = row.userId == null ? null : BigInt(row.userId as bigint);
    const schedule = row.scheduleDate as Date | null;
    const createdAt = row.createdAt as Date;
    const updatedAt = row.updatedAt as Date;
    const deletedAt = row.deletedAt as Date | null;
    return {
      id: Number(id),
      enquiry_id: Number(enquiryId),
      enquiryId: Number(enquiryId),
      user_id: userId ? Number(userId) : null,
      userId: userId ? Number(userId) : null,
      schedule_date: schedule ? schedule.toISOString().slice(0, 10) : null,
      scheduleDate: schedule ? schedule.toISOString().slice(0, 10) : null,
      method: String(row.method).toLowerCase(),
      outcome: (row.outcome as string) ?? null,
      status: String(row.status).toLowerCase(),
      created_at: createdAt.toISOString(),
      createdAt: createdAt.toISOString(),
      updated_at: updatedAt.toISOString(),
      updatedAt: updatedAt.toISOString(),
      deleted_at: deletedAt ? deletedAt.toISOString() : null,
      deletedAt: deletedAt ? deletedAt.toISOString() : null,
    };
  }
}
