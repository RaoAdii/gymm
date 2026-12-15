import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StaffLeaveType, Status } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateStaffAttendanceDto } from './dto/staff-attendance.dto';
import {
  CancelStaffLeaveDto,
  CreateStaffLeaveDto,
  ReviewStaffLeaveDto,
  StaffLeaveTypeInput,
  UpdateStaffLeaveDto,
} from './dto/staff-leave.dto';

type Trashed = 'with' | 'only' | 'without';
type DateRange = string | { from?: string; to?: string };

export interface StaffUser {
  id: number | bigint | string;
  status?: string;
  roles?: string[];
  permissions?: string[];
}

export interface StaffIndexParams {
  q?: unknown;
  page?: unknown;
  per_page?: unknown;
  perPage?: unknown;
  sort?: unknown;
  trashed?: unknown;
  include?: unknown;
  filter?: unknown;
  [key: string]: unknown;
}

export interface StaffActivityIndexParams extends StaffIndexParams {}

const staffSelect = { id: true, name: true, email: true, status: true } satisfies Prisma.UserSelect;
const attendanceCheckerSelect = { id: true, name: true, email: true } satisfies Prisma.UserSelect;
const activityUserSelect = { id: true, name: true, email: true } satisfies Prisma.UserSelect;
const leaveRelations = {
  staff: { select: staffSelect },
  reviewedBy: { select: staffSelect },
  cancelledBy: { select: staffSelect },
} satisfies Prisma.StaffLeaveInclude;

const leaveTypes: Record<StaffLeaveTypeInput, StaffLeaveType> = {
  casual: StaffLeaveType.CASUAL,
  sick: StaffLeaveType.SICK,
  unpaid: StaffLeaveType.UNPAID,
  other: StaffLeaveType.OTHER,
  annual: StaffLeaveType.ANNUAL,
  maternity: StaffLeaveType.MATERNITY,
  paternity: StaffLeaveType.PATERNITY,
};
const sortableAttendance: Record<string, keyof Prisma.StaffAttendanceOrderByWithRelationInput> = {
  id: 'id',
  checked_in_at: 'checkedInAt',
  checkedInAt: 'checkedInAt',
  visited_on: 'visitedOn',
  visitedOn: 'visitedOn',
  created_at: 'createdAt',
  createdAt: 'createdAt',
};
const sortableLeave: Record<string, keyof Prisma.StaffLeaveOrderByWithRelationInput> = {
  id: 'id',
  start_date: 'startDate',
  startDate: 'startDate',
  end_date: 'endDate',
  endDate: 'endDate',
  created_at: 'createdAt',
  createdAt: 'createdAt',
};
const sortableActivity: Record<string, keyof Prisma.StaffActivityOrderByWithRelationInput> = {
  id: 'id',
  created_at: 'createdAt',
  createdAt: 'createdAt',
  activity_type: 'activityType',
  activityType: 'activityType',
};

@Injectable()
export class StaffService {
  constructor(private readonly prisma: PrismaService) {}

  async findStaffAttendances(params: StaffIndexParams) {
    const pagination = parsePagination(params);
    const trashed = parseTrashed(params.trashed);
    const filters = parseObject(params.filter, 'filter', [
      'staffId',
      'visitedOn',
      'visited_on',
      'createdAt',
      'created_at',
    ]);
    const where: Prisma.StaffAttendanceWhereInput = {};
    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };
    const search = optionalString(params.q, 'q')?.trim();
    if (search) {
      where.staff = {
        OR: [{ name: { contains: search } }, { email: { contains: search } }],
      };
    }
    if (filters.staffId !== undefined && filters.staffId !== '') {
      where.staffId = BigInt(parsePositiveInt(filters.staffId, 'filter[staffId]'));
    }
    const visitedOn = filters.visitedOn ?? filters.visited_on;
    if (visitedOn !== undefined && visitedOn !== '') {
      where.visitedOn = parseDateFilter(visitedOn as DateRange, 'filter[visitedOn]', true);
    }
    const createdAt = filters.createdAt ?? filters.created_at;
    if (createdAt !== undefined && createdAt !== '') {
      where.createdAt = parseDateFilter(createdAt as DateRange, 'filter[createdAt]', false);
    }
    const orderBy = parseSort(params.sort, sortableAttendance, 'checkedInAt');
    const [records, total] = await Promise.all([
      this.prisma.staffAttendance.findMany({
        where,
        include: {
          staff: { select: staffSelect },
          checkedInBy: { select: attendanceCheckerSelect },
        },
        orderBy,
        skip: (pagination.page - 1) * pagination.perPage,
        take: pagination.perPage,
      }),
      this.prisma.staffAttendance.count({ where }),
    ]);
    return {
      data: records.map(record => mapBigIntRecord(record)),
      meta: paginationMeta(total, pagination.page, pagination.perPage),
    };
  }

  async findStaffAttendance(id: number) {
    const record = await this.prisma.staffAttendance.findFirst({
      where: { id: BigInt(id), deletedAt: null },
      include: { staff: { select: staffSelect }, checkedInBy: { select: attendanceCheckerSelect } },
    });
    if (!record) throw new NotFoundException(`Staff attendance with ID ${id} not found`);
    return mapBigIntRecord(record);
  }

  async checkInStaff(dto: CreateStaffAttendanceDto, actor: StaffUser) {
    const staffId = parsePositiveInt(dto.staffId, 'staffId');
    const checkedInAt =
      dto.checkedInAt === undefined ? new Date() : parseTimestamp(dto.checkedInAt, 'checkedInAt');
    const staff = await this.prisma.user.findFirst({
      where: { id: BigInt(staffId), deletedAt: null },
      select: { id: true, status: true },
    });
    if (!staff) throw new NotFoundException(`Staff member with ID ${staffId} not found`);
    if (staff.status !== Status.ACTIVE) {
      throw new BadRequestException('Only active staff can check in');
    }

    const day = businessDay(checkedInAt);
    const visitedOn = parseDate(day, 'visitedOn');
    const existing = await this.prisma.staffAttendance.findFirst({
      where: { staffId: staff.id, visitedOn },
    });
    if (existing) {
      throw new ConflictException({
        message: 'Staff attendance has already been recorded today',
        attendance: mapBigIntRecord(existing),
      });
    }

    try {
      const attendance = await this.prisma.staffAttendance.create({
        data: {
          staffId: staff.id,
          checkedInById: BigInt(actor.id),
          checkedInAt,
          visitedOn,
        },
        include: {
          staff: { select: staffSelect },
          checkedInBy: { select: attendanceCheckerSelect },
        },
      });
      return mapBigIntRecord(attendance);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Staff attendance has already been recorded today');
      }
      throw error;
    }
  }

  async findStaffLeaves(params: StaffIndexParams, actor: StaffUser) {
    const pagination = parsePagination(params);
    const trashed = parseTrashed(params.trashed);
    const filters = parseObject(params.filter, 'filter', [
      'staffId',
      'status',
      'type',
      'date',
      'startDate',
      'endDate',
    ]);
    const canViewAll = hasPermission(actor, 'ViewAny:StaffLeave');
    const where: Prisma.StaffLeaveWhereInput = {};
    if (!canViewAll) where.staffId = BigInt(actor.id);
    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };
    if (canViewAll && filters.staffId !== undefined && filters.staffId !== '') {
      where.staffId = BigInt(parsePositiveInt(filters.staffId, 'filter[staffId]'));
    }
    const search = optionalString(params.q, 'q')?.trim();
    if (search) {
      where.OR = [{ reason: { contains: search } }, { staff: { name: { contains: search } } }];
    }
    if (filters.status !== undefined && filters.status !== '') {
      const status = optionalString(filters.status, 'filter[status]')?.toLowerCase();
      if (!status || !['pending', 'approved', 'rejected', 'cancelled'].includes(status)) {
        throw new BadRequestException('filter[status] is invalid');
      }
      where.status = status;
    }
    if (filters.type !== undefined && filters.type !== '') {
      where.type = parseLeaveType(filters.type);
    }
    const range = (filters.date ??
      (filters.startDate !== undefined || filters.endDate !== undefined
        ? {
            from: filters.startDate as string | undefined,
            to: filters.endDate as string | undefined,
          }
        : undefined)) as DateRange | undefined;
    if (range) {
      const parsed = parseRange(range, 'filter[date]');
      if (parsed.from) where.endDate = { gte: parsed.from };
      if (parsed.to) where.startDate = { lte: parsed.to };
    }
    const orderBy = parseSort(params.sort, sortableLeave, 'startDate', 'desc');
    const [records, total] = await Promise.all([
      this.prisma.staffLeave.findMany({
        where,
        include: leaveRelations,
        orderBy,
        skip: (pagination.page - 1) * pagination.perPage,
        take: pagination.perPage,
      }),
      this.prisma.staffLeave.count({ where }),
    ]);
    return {
      data: records.map(record => mapBigIntRecord(record)),
      meta: paginationMeta(total, pagination.page, pagination.perPage),
    };
  }

  async findStaffLeave(id: number, actor: StaffUser) {
    const record = await this.prisma.staffLeave.findFirst({
      where: { id: BigInt(id), deletedAt: null },
      include: leaveRelations,
    });
    if (!record) throw new NotFoundException(`Staff leave with ID ${id} not found`);
    assertLeaveVisible(actor, record.staffId, 'View:StaffLeave');
    return mapBigIntRecord(record);
  }

  async createStaffLeave(dto: CreateStaffLeaveDto, actor: StaffUser) {
    const staffId = hasPermission(actor, 'ViewAny:StaffLeave')
      ? parsePositiveInt(dto.staffId ?? actor.id, 'staffId')
      : parsePositiveInt(actor.id, 'staffId');
    const staff = await this.prisma.user.findFirst({
      where: { id: BigInt(staffId), deletedAt: null },
      select: { id: true },
    });
    if (!staff) throw new NotFoundException(`Staff member with ID ${staffId} not found`);
    const type = parseLeaveType(dto.type);
    const startDate = parseDate(dto.startDate, 'startDate');
    const endDate = parseDate(dto.endDate, 'endDate');
    validateDateOrder(startDate, endDate);
    await this.assertNoLeaveOverlap(staff.id, startDate, endDate);
    const record = await this.prisma.staffLeave.create({
      data: {
        staffId: staff.id,
        type,
        startDate,
        endDate,
        reason: requiredText(dto.reason, 'reason'),
      },
      include: leaveRelations,
    });
    return mapBigIntRecord(record);
  }

  async updateStaffLeave(id: number, dto: UpdateStaffLeaveDto, actor: StaffUser) {
    const existing = await this.findMutableLeave(id);
    assertPending(existing.status);
    assertLeaveVisible(actor, existing.staffId, 'Update:StaffLeave');
    const data: Prisma.StaffLeaveUncheckedUpdateInput = {};
    const targetStaffId =
      hasPermission(actor, 'ViewAny:StaffLeave') && dto.staffId !== undefined
        ? BigInt(parsePositiveInt(dto.staffId, 'staffId'))
        : existing.staffId;
    if (targetStaffId !== existing.staffId) {
      const staff = await this.prisma.user.findFirst({
        where: { id: targetStaffId, deletedAt: null },
        select: { id: true },
      });
      if (!staff) throw new NotFoundException(`Staff member with ID ${targetStaffId} not found`);
      data.staffId = targetStaffId;
    }
    const startDate =
      dto.startDate === undefined ? existing.startDate : parseDate(dto.startDate, 'startDate');
    const endDate =
      dto.endDate === undefined ? existing.endDate : parseDate(dto.endDate, 'endDate');
    validateDateOrder(startDate, endDate);
    if (dto.startDate !== undefined || dto.endDate !== undefined) {
      await this.assertNoLeaveOverlap(targetStaffId, startDate, endDate, existing.id);
      data.startDate = startDate;
      data.endDate = endDate;
    }
    if (targetStaffId !== existing.staffId) {
      await this.assertNoLeaveOverlap(targetStaffId, startDate, endDate, existing.id);
    }
    if (dto.type !== undefined) data.type = parseLeaveType(dto.type);
    if (dto.reason !== undefined) data.reason = requiredText(dto.reason, 'reason');
    const record = await this.prisma.staffLeave.update({
      where: { id: existing.id },
      data,
      include: leaveRelations,
    });
    return mapBigIntRecord(record);
  }

  async deleteStaffLeave(id: number, actor: StaffUser) {
    const existing = await this.findMutableLeave(id);
    assertPending(existing.status);
    assertLeaveVisible(actor, existing.staffId, 'Delete:StaffLeave');
    await this.prisma.staffLeave.updateMany({
      where: { id: existing.id, deletedAt: null, status: 'pending' },
      data: { deletedAt: new Date() },
    });
  }

  async reviewStaffLeave(id: number, dto: ReviewStaffLeaveDto, actor: StaffUser) {
    if (!hasPermission(actor, 'Update:StaffLeave')) {
      throw new ForbiddenException('Insufficient permissions to review staff leave');
    }
    const existing = await this.findMutableLeave(id);
    if (existing.status !== 'pending') {
      throw new BadRequestException('This staff leave request has already been reviewed');
    }
    if (existing.staffId === BigInt(actor.id)) {
      throw new ForbiddenException('Staff members cannot review their own leave requests');
    }
    const note =
      dto.reviewNote === undefined || dto.reviewNote === null
        ? null
        : requiredText(dto.reviewNote, 'reviewNote');
    if (dto.status === 'rejected' && note === null) {
      throw new BadRequestException('A review note is required when rejecting a leave request');
    }
    const result = await this.prisma.staffLeave.updateMany({
      where: { id: existing.id, deletedAt: null, status: 'pending' },
      data: {
        status: dto.status,
        reviewedById: BigInt(actor.id),
        reviewedAt: new Date(),
        reviewNote: dto.status === 'rejected' ? note : null,
      },
    });
    if (result.count !== 1)
      throw new ConflictException('This staff leave request has already been reviewed');
    return this.findStaffLeave(id, {
      ...actor,
      permissions: [...(actor.permissions ?? []), 'View:StaffLeave'],
    });
  }

  async cancelStaffLeave(id: number, dto: CancelStaffLeaveDto, actor: StaffUser) {
    const existing = await this.findMutableLeave(id);
    const isOwner = existing.staffId === BigInt(actor.id);
    const mayCancel =
      (existing.status === 'pending' && isOwner) ||
      (existing.status === 'approved' && hasPermission(actor, 'Update:StaffLeave'));
    if (!mayCancel)
      throw new ForbiddenException('This staff leave request cannot be cancelled by you');
    const result = await this.prisma.staffLeave.updateMany({
      where: { id: existing.id, deletedAt: null, status: existing.status },
      data: {
        status: 'cancelled',
        cancelledById: BigInt(actor.id),
        cancelledAt: new Date(),
        cancellationReason: requiredText(dto.cancellationReason, 'cancellationReason'),
      },
    });
    if (result.count !== 1)
      throw new ConflictException('This staff leave request changed while being cancelled');
    return this.findStaffLeave(id, {
      ...actor,
      permissions: [...(actor.permissions ?? []), 'View:StaffLeave'],
    });
  }

  async findStaffActivities(params: StaffActivityIndexParams) {
    const pagination = parsePagination(params);
    const trashed = parseTrashed(params.trashed);
    const filters = parseObject(params.filter, 'filter', [
      'userId',
      'subjectType',
      'subjectId',
      'activityType',
    ]);
    const where: Prisma.StaffActivityWhereInput = {};
    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };
    if (filters.userId !== undefined && filters.userId !== '') {
      where.userId = BigInt(parsePositiveInt(filters.userId, 'filter[userId]'));
    }
    if (filters.subjectType !== undefined && filters.subjectType !== '') {
      where.subjectType = optionalString(filters.subjectType, 'filter[subjectType]');
    }
    if (filters.subjectId !== undefined && filters.subjectId !== '') {
      where.subjectId = BigInt(parsePositiveInt(filters.subjectId, 'filter[subjectId]'));
    }
    if (filters.activityType !== undefined && filters.activityType !== '') {
      where.activityType = optionalString(filters.activityType, 'filter[activityType]');
    }
    const q = optionalString(params.q, 'q')?.trim();
    if (q) {
      where.OR = [
        { description: { contains: q } },
        { subjectType: { contains: q } },
        { activityType: { contains: q } },
      ];
    }
    const orderBy = parseSort(params.sort, sortableActivity, 'createdAt', 'desc');
    const [records, total] = await Promise.all([
      this.prisma.staffActivity.findMany({
        where,
        include: { user: { select: activityUserSelect } },
        orderBy,
        skip: (pagination.page - 1) * pagination.perPage,
        take: pagination.perPage,
      }),
      this.prisma.staffActivity.count({ where }),
    ]);
    return {
      data: records.map(record => mapActivityRecord(record)),
      meta: paginationMeta(total, pagination.page, pagination.perPage),
    };
  }

  async findStaffActivity(id: number) {
    const record = await this.prisma.staffActivity.findFirst({
      where: { id: BigInt(id), deletedAt: null },
      include: { user: { select: activityUserSelect } },
    });
    if (!record) throw new NotFoundException(`Staff activity with ID ${id} not found`);
    return mapActivityRecord(record);
  }

  private async findMutableLeave(id: number) {
    const record = await this.prisma.staffLeave.findFirst({
      where: { id: BigInt(id), deletedAt: null },
      include: leaveRelations,
    });
    if (!record) throw new NotFoundException(`Staff leave with ID ${id} not found`);
    return record;
  }

  private async assertNoLeaveOverlap(
    staffId: bigint,
    startDate: Date,
    endDate: Date,
    excludeId?: bigint
  ): Promise<void> {
    const overlap = await this.prisma.staffLeave.findFirst({
      where: {
        staffId,
        deletedAt: null,
        status: { in: ['pending', 'approved'] },
        startDate: { lte: endDate },
        endDate: { gte: startDate },
        ...(excludeId === undefined ? {} : { id: { not: excludeId } }),
      },
      select: { id: true },
    });
    if (overlap) {
      throw new ConflictException({
        message: 'The requested leave overlaps an existing pending or approved leave',
        errors: { startDate: ['The requested leave overlaps an existing leave'] },
      });
    }
  }
}

function mapBigIntRecord(record: unknown): Record<string, unknown> {
  if (!record || typeof record !== 'object') return {};
  const mapped: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (typeof value === 'bigint') mapped[key] = Number(value);
    else if (
      value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      !(value instanceof Date)
    ) {
      mapped[key] = mapBigIntRecord(value);
    } else mapped[key] = value;
  }
  return mapped;
}

function mapActivityRecord(record: unknown): Record<string, unknown> {
  const mapped = mapBigIntRecord(record);
  const subject =
    String(mapped.subjectType ?? '')
      .split(/[\\/]/)
      .pop() ?? '';
  const safeFields: Record<string, string[]> = {
    Member: [
      'code',
      'name',
      'email',
      'contact',
      'emergency_contact',
      'gender',
      'dob',
      'address',
      'country',
      'state',
      'city',
      'pincode',
      'source',
      'goal',
      'status',
    ],
    Enquiry: [
      'user_id',
      'name',
      'email',
      'contact',
      'date',
      'gender',
      'dob',
      'status',
      'address',
      'country',
      'state',
      'city',
      'pincode',
      'interested_in',
      'source',
      'goal',
      'start_by',
      'lost_reason',
      'converted_at',
    ],
    Subscription: [
      'renewed_from_subscription_id',
      'member_id',
      'plan_id',
      'start_date',
      'end_date',
      'status',
    ],
    Invoice: [
      'number',
      'subscription_id',
      'date',
      'due_date',
      'payment_method',
      'status',
      'tax',
      'discount',
      'discount_amount',
      'paid_amount',
      'total_amount',
      'due_amount',
      'subscription_fee',
    ],
    InvoiceTransaction: [
      'invoice_id',
      'type',
      'amount',
      'occurred_at',
      'payment_method',
      'reference_id',
    ],
    Expense: [
      'name',
      'amount',
      'date',
      'due_date',
      'paid_at',
      'category',
      'status',
      'vendor',
      'payment_method',
      'payment_reference',
    ],
    Attendance: ['member_id', 'subscription_id', 'checked_in_by_id', 'checked_in_at'],
    StaffAttendance: ['staff_id', 'checked_in_by_id', 'checked_in_at'],
    StaffLeave: [
      'staff_id',
      'type',
      'start_date',
      'end_date',
      'status',
      'reviewed_by_id',
      'reviewed_at',
      'cancelled_by_id',
      'cancelled_at',
    ],
    Plan: ['name', 'code', 'service_id', 'amount', 'days', 'status'],
    Service: ['name'],
    User: ['name', 'email', 'status', 'contact', 'emergency_contact', 'joining_date'],
  };
  const allowed = new Set(safeFields[subject] ?? []);
  const metadata = mapped.metadata;
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    mapped.metadata = null;
    return mapped;
  }
  const source = metadata as Record<string, unknown>;
  const filterValues = (values: unknown): Record<string, unknown> => {
    if (!values || typeof values !== 'object' || Array.isArray(values)) return {};
    return Object.fromEntries(
      Object.entries(values as Record<string, unknown>).filter(([key]) => allowed.has(key))
    );
  };
  const hasChanges = Object.hasOwn(source, 'old') || Object.hasOwn(source, 'attributes');
  mapped.metadata = hasChanges
    ? { old: filterValues(source.old), attributes: filterValues(source.attributes) }
    : filterValues(source);
  return mapped;
}

function parsePagination(params: StaffIndexParams) {
  const page = params.page === undefined ? 1 : parsePositiveInt(params.page, 'page');
  const perPage = Math.min(
    params.per_page === undefined && params.perPage === undefined
      ? 15
      : parsePositiveInt(params.per_page ?? params.perPage, 'per_page'),
    100
  );
  return { page, perPage };
}

function paginationMeta(total: number, page: number, perPage: number) {
  return { total, page, perPage, lastPage: Math.ceil(total / perPage) };
}

function parsePositiveInt(value: unknown, field: string): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new BadRequestException(`${field} must be a positive integer`);
  }
  return parsed;
}

function optionalString(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') throw new BadRequestException(`${field} must be a string`);
  return value;
}

function requiredText(value: unknown, field: string): string {
  const text = optionalString(value, field)?.trim();
  if (!text) throw new BadRequestException(`${field} must not be empty`);
  if (text.length > 2000) throw new BadRequestException(`${field} must be at most 2000 characters`);
  return text;
}

function parseTrashed(value: unknown): Trashed {
  if (value === undefined || value === null || value === '') return 'without';
  if (value === 'with' || value === 'only' || value === 'without') return value;
  throw new BadRequestException('trashed must be with, only, or without');
}

function parseObject(
  value: unknown,
  field: string,
  allowedFields: string[]
): Record<string, unknown> {
  if (value === undefined || value === null || value === '') return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException(`${field} must be an object`);
  }
  const result = value as Record<string, unknown>;
  const invalid = Object.keys(result).find(key => !allowedFields.includes(key));
  if (invalid) throw new BadRequestException(`${field}[${invalid}] is not supported`);
  return result;
}

function parseSort<T extends Record<string, string>>(
  input: unknown,
  fields: T,
  defaultField: T[keyof T],
  defaultDirection: 'asc' | 'desc' = 'asc'
): Record<string, 'asc' | 'desc'>[] {
  if (input === undefined || input === null || input === '') {
    return [{ [defaultField]: defaultDirection }];
  }
  if (typeof input !== 'string') throw new BadRequestException('sort must be a string');
  return input.split(',').map(part => {
    const [rawField, rawDirection] = part.trim().split(':');
    const descending = rawField.startsWith('-');
    const field = descending ? rawField.slice(1) : rawField;
    const direction = rawDirection ?? (descending ? 'desc' : 'asc');
    const column = fields[field];
    if (!column || !['asc', 'desc'].includes(direction)) {
      throw new BadRequestException(`sort[${part}] is not supported`);
    }
    return { [column]: direction as 'asc' | 'desc' };
  });
}

function parseDate(value: string, field: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new BadRequestException(`${field} must use YYYY-MM-DD`);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException(`${field} must be a valid date`);
  }
  return parsed;
}

function parseTimestamp(value: string, field: string): Date {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime()))
    throw new BadRequestException(`${field} must be a valid timestamp`);
  return parsed;
}

function parseDateFilter(
  value: DateRange,
  field: string,
  dateOnly: boolean
): Prisma.DateTimeFilter {
  if (typeof value === 'string') {
    const range = value.split('..');
    if (range.length === 1) {
      const date = parseDate(range[0], field);
      return dateOnly ? { equals: date } : { gte: date, lte: endOfDay(date) };
    }
    if (range.length !== 2 || !range[0] || !range[1]) {
      throw new BadRequestException(`${field} must be a date or from..to`);
    }
    return { gte: parseDate(range[0], field), lte: endOfDay(parseDate(range[1], field)) };
  }
  const range = parseRange(value, field);
  return {
    ...(range.from ? { gte: range.from } : {}),
    ...(range.to ? { lte: endOfDay(range.to) } : {}),
  };
}

function parseRange(value: DateRange, field: string): { from?: Date; to?: Date } {
  if (typeof value === 'string') {
    const parts = value.split('..');
    if (parts.length === 1) {
      const date = parseDate(parts[0], field);
      return { from: date, to: date };
    }
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new BadRequestException(`${field} must be a date or from..to`);
    }
    return { from: parseDate(parts[0], field), to: parseDate(parts[1], field) };
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException(`${field} must be a date range`);
  }
  return {
    ...(value.from ? { from: parseDate(value.from, field) } : {}),
    ...(value.to ? { to: parseDate(value.to, field) } : {}),
  };
}

function endOfDay(value: Date): Date {
  return new Date(value.getTime() + 86_399_999);
}

function validateDateOrder(startDate: Date, endDate: Date): void {
  if (endDate < startDate) {
    throw new BadRequestException({
      message: 'Leave end date must be on or after the start date',
      errors: { endDate: ['Leave end date must be on or after the start date'] },
    });
  }
}

function parseLeaveType(value: unknown): StaffLeaveType {
  const normalized = optionalString(value, 'type')?.toLowerCase();
  if (!normalized || !(normalized in leaveTypes)) throw new BadRequestException('type is invalid');
  return leaveTypes[normalized as StaffLeaveTypeInput];
}

function assertLeaveVisible(actor: StaffUser, staffId: bigint, permission: string): void {
  if (staffId !== BigInt(actor.id) && !hasPermission(actor, permission)) {
    throw new ForbiddenException('You are not allowed to access this staff leave request');
  }
}

function hasPermission(actor: StaffUser, permission: string): boolean {
  return (
    actor.roles?.includes('super_admin') === true ||
    actor.permissions?.includes(permission) === true
  );
}

function assertPending(status: string): void {
  if (status !== 'pending')
    throw new BadRequestException('Only pending leave requests can be changed');
}

function businessDay(value: Date): string {
  const timeZone = process.env.APP_TIMEZONE || 'UTC';
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(value);
    const part = (type: string) => parts.find(item => item.type === type)?.value;
    return `${part('year')}-${part('month')}-${part('day')}`;
  } catch {
    return value.toISOString().slice(0, 10);
  }
}

function isUniqueViolation(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 'P2002');
}
