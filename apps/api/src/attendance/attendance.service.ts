import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Attendance, Prisma, Status, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAttendanceDto } from './dto/create-attendance.dto';

type Trashed = 'with' | 'only' | 'without';
type DateRange = string | { from?: string; to?: string };

export interface AttendanceIndexParams {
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

interface AttendanceFilters {
  memberId?: unknown;
  visitedOn?: DateRange;
  visited_on?: DateRange;
  createdAt?: DateRange;
  created_at?: DateRange;
  [key: string]: unknown;
}

const sortable: Record<string, keyof Prisma.AttendanceOrderByWithRelationInput> = {
  id: 'id',
  checked_in_at: 'checkedInAt',
  checkedInAt: 'checkedInAt',
  visited_on: 'visitedOn',
  visitedOn: 'visitedOn',
  created_at: 'createdAt',
  createdAt: 'createdAt',
};
const includeFields = new Set(['member', 'subscription', 'checkedInBy']);

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  async checkIn(dto: CreateAttendanceDto, checkedInById: bigint | number) {
    const memberId = BigInt(positiveInteger(dto.memberId, 0, 'memberId'));
    const checkedInAt =
      dto.checkedInAt === undefined ? new Date() : parseTimestamp(dto.checkedInAt, 'checkedInAt');
    const member = await this.prisma.member.findFirst({
      where: { id: memberId, deletedAt: null },
      select: { id: true, status: true },
    });
    if (!member || member.status !== Status.ACTIVE) {
      throw new BadRequestException('Only active members can check in');
    }

    const visitedOn = parseDate(businessDay(checkedInAt), 'visitedOn');
    const subscription = await this.prisma.subscription.findFirst({
      where: {
        memberId,
        deletedAt: null,
        status: { in: [SubscriptionStatus.ONGOING, SubscriptionStatus.EXPIRING] },
        startDate: { lte: visitedOn },
        endDate: { gte: visitedOn },
      },
      orderBy: [{ endDate: 'desc' }, { id: 'desc' }],
      select: { id: true },
    });
    if (!subscription) {
      throw new BadRequestException('A current membership is required to check in');
    }

    const existing = await this.prisma.attendance.findFirst({
      where: { memberId, visitedOn },
    });
    if (existing) {
      throw new ConflictException({
        message: 'Attendance has already been recorded today',
        attendance: mapBigIntRecord(existing),
      });
    }

    try {
      const attendance = await this.prisma.attendance.create({
        data: {
          memberId,
          subscriptionId: subscription.id,
          checkedInById: BigInt(checkedInById),
          checkedInAt,
          visitedOn,
        },
        include: {
          member: { select: memberSelect },
          subscription: { select: subscriptionSelect },
          checkedInBy: { select: userSelect },
        },
      });
      return this.mapAttendance(attendance);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Attendance has already been recorded today');
      }
      throw error;
    }
  }

  async findAll(params: AttendanceIndexParams) {
    const page = positiveInteger(params.page, 1, 'page');
    const perPage = Math.min(
      positiveInteger(params.per_page ?? params.perPage, 15, 'per_page'),
      100
    );
    const trashed = parseTrashed(params.trashed);
    const include = parseIncludes(params.include);
    const filters = parseFilters(params.filter);
    const where: Prisma.AttendanceWhereInput = {};

    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };
    const q = optionalString(params.q, 'q')?.trim();
    if (q) {
      where.member = {
        OR: [
          { firstName: { contains: q } },
          { lastName: { contains: q } },
          { code: { contains: q } },
          { email: { contains: q } },
        ],
      };
    }

    const memberId = filters.memberId;
    if (memberId !== undefined && memberId !== '') {
      where.memberId = BigInt(positiveInteger(memberId, 0, 'filter[memberId]'));
    }
    const visitedOn = filters.visitedOn ?? filters.visited_on;
    if (visitedOn !== undefined && visitedOn !== '') {
      where.visitedOn = dateFilter(visitedOn, 'filter[visitedOn]');
    }
    const createdAt = filters.createdAt ?? filters.created_at;
    if (createdAt !== undefined && createdAt !== '') {
      where.createdAt = dateFilter(createdAt, 'filter[createdAt]', false);
    }

    const orderBy = parseSort(params.sort);
    const [records, total] = await Promise.all([
      this.prisma.attendance.findMany({
        where,
        include: {
          ...(include.has('member') ? { member: { select: memberSelect } } : {}),
          ...(include.has('subscription') ? { subscription: { select: subscriptionSelect } } : {}),
          ...(include.has('checkedInBy') ? { checkedInBy: { select: userSelect } } : {}),
        },
        orderBy,
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.attendance.count({ where }),
    ]);

    return {
      data: records.map(record => this.mapAttendance(record)),
      meta: { total, page, perPage, lastPage: Math.ceil(total / perPage) },
    };
  }

  async findOne(id: number, trashedInput?: unknown) {
    const trashed = parseTrashed(trashedInput);
    const where: Prisma.AttendanceWhereInput = { id: BigInt(id) };
    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };
    const record = await this.prisma.attendance.findFirst({
      where,
      include: {
        member: { select: memberSelect },
        subscription: { select: subscriptionSelect },
        checkedInBy: { select: userSelect },
      },
    });
    if (!record) throw new NotFoundException(`Attendance with ID ${id} not found`);
    return this.mapAttendance(record);
  }

  private mapAttendance(record: Attendance & Record<string, unknown>) {
    const { member, subscription, checkedInBy, ...data } = record;
    return {
      ...data,
      id: Number(record.id),
      memberId: Number(record.memberId),
      subscriptionId: record.subscriptionId === null ? null : Number(record.subscriptionId),
      checkedInById: record.checkedInById === null ? null : Number(record.checkedInById),
      ...(member ? { member: mapRelation(member) } : {}),
      ...(subscription ? { subscription: mapRelation(subscription) } : {}),
      ...(checkedInBy ? { checkedInBy: mapRelation(checkedInBy) } : {}),
    };
  }
}

const memberSelect = {
  id: true,
  code: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
} satisfies Prisma.MemberSelect;
const subscriptionSelect = {
  id: true,
  startDate: true,
  endDate: true,
  status: true,
} satisfies Prisma.SubscriptionSelect;
const userSelect = { id: true, name: true, email: true } satisfies Prisma.UserSelect;

function mapRelation(value: unknown): unknown {
  if (!value || typeof value !== 'object' || !('id' in value)) return value;
  const record = value as Record<string, unknown>;
  return { ...record, id: Number(record.id) };
}

function positiveInteger(value: unknown, fallback: number, field: string): number {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new BadRequestException(`${field} must be a positive integer`);
  }
  return parsed;
}

function parseTimestamp(value: string, field: string): Date {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime()))
    throw new BadRequestException(`${field} must be a valid timestamp`);
  return parsed;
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

function mapBigIntRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object') return {};
  const mapped: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item === 'bigint') mapped[key] = Number(item);
    else if (item && typeof item === 'object' && !Array.isArray(item) && !(item instanceof Date)) {
      mapped[key] = mapBigIntRecord(item);
    } else mapped[key] = item;
  }
  return mapped;
}

function optionalString(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') throw new BadRequestException(`${field} must be a string`);
  return value;
}

function parseTrashed(value: unknown): Trashed {
  if (value === undefined || value === null || value === '') return 'without';
  if (value === 'with' || value === 'only' || value === 'without') return value;
  throw new BadRequestException('trashed must be with, only, or without');
}

function parseIncludes(value: unknown): Set<string> {
  if (value === undefined || value === null || value === '') return new Set();
  if (typeof value !== 'string')
    throw new BadRequestException('include must be a comma-separated string');
  const fields = value
    .split(',')
    .map(field => field.trim())
    .filter(Boolean);
  const invalid = fields.find(field => !includeFields.has(field));
  if (invalid) throw new BadRequestException(`include[${invalid}] is not supported`);
  return new Set(fields);
}

function parseFilters(value: unknown): AttendanceFilters {
  if (value === undefined || value === null || value === '') return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('filter must be an object');
  }
  const filters = value as AttendanceFilters;
  const allowed = new Set(['memberId', 'visitedOn', 'visited_on', 'createdAt', 'created_at']);
  const invalid = Object.keys(filters).find(field => !allowed.has(field));
  if (invalid) throw new BadRequestException(`filter[${invalid}] is not supported`);
  return filters;
}

function parseDate(value: string, field: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BadRequestException(`${field} must use YYYY-MM-DD`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException(`${field} must be a valid date`);
  }
  return date;
}

function dateFilter(value: DateRange, field: string, dateOnly = true): Prisma.DateTimeFilter {
  const fromEndOfDay = (date: Date) => new Date(date.getTime() + 86_399_999);
  const start = (input: string) => parseDate(input, field);
  const end = (input: string) => fromEndOfDay(parseDate(input, field));
  if (typeof value === 'string') {
    const range = value.split('..');
    if (range.length === 1) {
      const day = start(range[0]);
      return dateOnly ? { equals: day } : { gte: day, lte: end(range[0]) };
    }
    if (range.length !== 2 || !range[0] || !range[1]) {
      throw new BadRequestException(`${field} must be a date or from..to`);
    }
    return { gte: start(range[0]), lte: end(range[1]) };
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException(`${field} must be a date range`);
  }
  const filter: Prisma.DateTimeFilter = {};
  if (value.from !== undefined) filter.gte = start(value.from);
  if (value.to !== undefined) filter.lte = end(value.to);
  return filter;
}

function parseSort(value: unknown): Prisma.AttendanceOrderByWithRelationInput[] {
  if (value === undefined || value === null || value === '') return [{ checkedInAt: 'desc' }];
  if (typeof value !== 'string') throw new BadRequestException('sort must be a string');
  const result = value.split(',').map(item => {
    const [fieldInput, directionInput] = item.trim().split(':');
    const descending = fieldInput.startsWith('-');
    const field = descending ? fieldInput.slice(1) : fieldInput;
    const order = directionInput ?? (descending ? 'desc' : 'asc');
    const column = sortable[field];
    if (!column || !['asc', 'desc'].includes(order)) {
      throw new BadRequestException(`sort[${item}] is not supported`);
    }
    return { [column]: order } as Prisma.AttendanceOrderByWithRelationInput;
  });
  return result.length ? result : [{ checkedInAt: 'desc' }];
}
