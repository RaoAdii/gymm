import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Expense, ExpenseStatus, Prisma } from '@prisma/client';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateExpenseDto,
  ExpensePaymentMethodInput,
  ExpenseStatusInput,
} from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';

type ExpenseStatusValue = 'pending' | 'paid' | 'overdue';
type TrashedFilter = 'with' | 'only' | 'without';
type ExpenseDateRange = string | { from?: string; to?: string };
type ExpenseFilterValue = string | ExpenseDateRange;

export interface ExpenseFilterParams {
  status?: string;
  category?: string;
  date?: ExpenseDateRange;
  created_at?: ExpenseDateRange;
  createdAt?: ExpenseDateRange;
  [key: string]: unknown;
}

export interface ExpenseIndexParams {
  q?: unknown;
  page?: unknown;
  per_page?: unknown;
  perPage?: unknown;
  sort?: unknown;
  trashed?: unknown;
  include?: unknown;
  status?: unknown;
  filter?: unknown;
  [key: string]: unknown;
}

export interface ExpenseResponse {
  id: number;
  name: string;
  amount: number;
  date: Date;
  dueDate: Date | null;
  paidAt: Date | null;
  category: string | null;
  status: ExpenseStatusValue;
  vendor: string | null;
  paymentMethod: string | null;
  paymentReference: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface ExpensePaginationMeta {
  total: number;
  page: number;
  perPage: number;
  lastPage: number;
}

const paymentMethods = new Set<string>(['cash', 'card', 'upi', 'bank_transfer', 'cheque', 'other']);

const statusTransitions: Record<ExpenseStatus, ReadonlySet<ExpenseStatus>> = {
  PENDING: new Set(['PENDING', 'PAID', 'OVERDUE']),
  OVERDUE: new Set(['OVERDUE', 'PENDING', 'PAID']),
  PAID: new Set(['PAID']),
};

const sortableFields: Record<string, keyof Prisma.ExpenseOrderByWithRelationInput> = {
  id: 'id',
  created_at: 'createdAt',
  createdAt: 'createdAt',
  date: 'date',
  amount: 'amount',
};

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('expenses') private readonly expensesQueue: Queue
  ) {}

  async create(dto: CreateExpenseDto): Promise<ExpenseResponse> {
    if (dto.amount === null || !Number.isFinite(dto.amount) || dto.amount < 0) {
      throw new BadRequestException('amount must be a non-negative number');
    }
    const status = this.toStoredStatus(dto.status) ?? ExpenseStatus.PENDING;
    const paidAt = status === ExpenseStatus.PAID ? this.parsePaidAt(dto.paidAt) : null;
    const paymentMethod =
      status === ExpenseStatus.PAID ? this.parsePaymentMethod(dto.paymentMethod) : null;

    if (status === ExpenseStatus.PAID && (!paidAt || !paymentMethod)) {
      throw new BadRequestException({
        message: 'Payment details are required for a paid expense',
        errors: {
          ...(paidAt ? {} : { paidAt: ['A paid expense must have a payment date'] }),
          ...(paymentMethod
            ? {}
            : { paymentMethod: ['A paid expense must have a payment method'] }),
        },
      });
    }

    const expense = await this.prisma.expense.create({
      data: {
        name: dto.name,
        amount: dto.amount,
        date: this.parseDate(dto.date, 'date'),
        dueDate: dto.dueDate == null ? null : this.parseDate(dto.dueDate, 'dueDate'),
        category: dto.category ?? '',
        status,
        vendor: dto.vendor ?? null,
        paidAt,
        paymentMethod,
        paymentReference: status === ExpenseStatus.PAID ? (dto.paymentReference ?? null) : null,
        notes: dto.notes ?? null,
      },
    });

    return this.mapExpense(expense);
  }

  async findAll(params: ExpenseIndexParams): Promise<{
    data: ExpenseResponse[];
    meta: ExpensePaginationMeta;
  }> {
    const page = this.parsePositiveInteger(params.page, 1, 'page');
    const perPage = Math.min(
      this.parsePositiveInteger(params.per_page ?? params.perPage, 15, 'per_page'),
      100
    );
    const trashed = this.parseTrashed(params.trashed);
    this.validateIncludes(params.include);
    const filter = this.parseFilters(params);
    const where: Prisma.ExpenseWhereInput = {};

    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };

    const search = this.parseOptionalString(params.q, 'q')?.trim();
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { category: { contains: search } },
        { vendor: { contains: search } },
        { notes: { contains: search } },
      ];
    }

    const statusFilter = filter.status ?? this.parseOptionalString(params.status, 'status');
    if (statusFilter !== undefined && statusFilter !== '') {
      const status = this.toStoredStatus(statusFilter);
      if (!status) throw new BadRequestException('filter[status] is invalid');
      where.status = status;
    }
    if (filter.category !== undefined && filter.category !== '') {
      where.category = filter.category;
    }
    if (filter.date !== undefined && filter.date !== '') {
      where.date = this.makeDateFilter(filter.date, true);
    }
    const createdAtRange = filter.created_at ?? filter.createdAt;
    if (createdAtRange !== undefined && createdAtRange !== '') {
      where.createdAt = this.makeDateFilter(createdAtRange, false);
    }

    const orderBy = this.parseSort(params.sort);
    const [expenses, total] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        orderBy,
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      this.prisma.expense.count({ where }),
    ]);

    return {
      data: expenses.map(expense => this.mapExpense(expense)),
      meta: { total, page, perPage, lastPage: Math.ceil(total / perPage) },
    };
  }

  async findOne(id: number, trashedInput?: unknown): Promise<ExpenseResponse> {
    const trashed = this.parseTrashed(trashedInput);
    const where: Prisma.ExpenseWhereInput = { id: BigInt(id) };
    if (trashed === 'without') where.deletedAt = null;
    if (trashed === 'only') where.deletedAt = { not: null };

    const expense = await this.prisma.expense.findFirst({ where });
    if (!expense) throw new NotFoundException(`Expense with ID ${id} not found`);
    return this.mapExpense(expense);
  }

  async update(id: number, dto: UpdateExpenseDto): Promise<ExpenseResponse> {
    return this.prisma.$transaction(async transaction => {
      await transaction.$queryRaw<Array<{ id: bigint }>>`
        SELECT id FROM expenses WHERE id = ${BigInt(id)} FOR UPDATE
      `;
      const existing = await transaction.expense.findFirst({
        where: { id: BigInt(id), deletedAt: null },
      });
      if (!existing) throw new NotFoundException(`Expense with ID ${id} not found`);

      const targetStatus =
        dto.status == null
          ? existing.status
          : this.toStoredStatus(dto.status as ExpenseStatusInput);
      if (!targetStatus || !statusTransitions[existing.status].has(targetStatus)) {
        throw new BadRequestException({
          message: 'The requested expense status transition is not allowed',
          errors: { status: ['The requested expense status transition is not allowed'] },
        });
      }

      const data: Prisma.ExpenseUpdateInput = {};
      if (dto.name !== undefined) data.name = dto.name;
      if (dto.amount !== undefined) {
        if (dto.amount === null || !Number.isFinite(dto.amount) || dto.amount < 0) {
          throw new BadRequestException('amount must be a non-negative number');
        }
        data.amount = dto.amount;
      }
      if (dto.date !== undefined) data.date = this.parseDate(dto.date, 'date');
      if (dto.dueDate !== undefined) {
        data.dueDate = dto.dueDate === null ? null : this.parseDate(dto.dueDate, 'dueDate');
      }
      if (dto.category !== undefined) data.category = dto.category ?? '';
      if (dto.vendor !== undefined) data.vendor = dto.vendor ?? null;
      if (dto.notes !== undefined) data.notes = dto.notes ?? null;
      if (dto.status != null) data.status = targetStatus;

      const suppliedPaidAt =
        dto.paidAt === undefined
          ? undefined
          : dto.paidAt === null
            ? null
            : this.parsePaidAt(dto.paidAt);
      const suppliedPaymentMethod =
        dto.paymentMethod === undefined
          ? undefined
          : dto.paymentMethod === null
            ? null
            : this.parsePaymentMethod(dto.paymentMethod);
      const suppliedPaymentReference =
        dto.paymentReference === undefined ? undefined : (dto.paymentReference ?? null);

      const nextPaidAt = suppliedPaidAt === undefined ? existing.paidAt : suppliedPaidAt;
      const nextPaymentMethod =
        suppliedPaymentMethod === undefined ? existing.paymentMethod : suppliedPaymentMethod;
      if (existing.status === ExpenseStatus.PAID) {
        const amountChanged =
          dto.amount !== undefined && Number(existing.amount) !== Number(dto.amount);
        const paidAtChanged =
          suppliedPaidAt !== undefined && !this.sameInstant(existing.paidAt, suppliedPaidAt);
        const methodChanged =
          suppliedPaymentMethod !== undefined && existing.paymentMethod !== suppliedPaymentMethod;
        const referenceChanged =
          suppliedPaymentReference !== undefined &&
          existing.paymentReference !== suppliedPaymentReference;
        if (amountChanged || paidAtChanged || methodChanged || referenceChanged) {
          throw new BadRequestException({
            message: 'Recorded payment details cannot be changed',
            errors: { status: ['Recorded payment details cannot be changed'] },
          });
        }
      }

      if (
        targetStatus === ExpenseStatus.PAID &&
        (!nextPaidAt || !nextPaymentMethod || !paymentMethods.has(nextPaymentMethod))
      ) {
        throw new BadRequestException({
          message: 'Payment details are required for a paid expense',
          errors: {
            ...(!nextPaidAt ? { paidAt: ['A paid expense must have a payment date'] } : {}),
            ...(!nextPaymentMethod || !paymentMethods.has(nextPaymentMethod)
              ? { paymentMethod: ['A paid expense must have a payment method'] }
              : {}),
          },
        });
      }

      if (targetStatus !== ExpenseStatus.PAID) {
        const dirtyPaymentData =
          (suppliedPaidAt !== undefined &&
            suppliedPaidAt !== null &&
            !this.sameInstant(existing.paidAt, suppliedPaidAt)) ||
          (suppliedPaymentMethod !== undefined &&
            suppliedPaymentMethod !== null &&
            existing.paymentMethod !== suppliedPaymentMethod) ||
          (suppliedPaymentReference !== undefined &&
            suppliedPaymentReference !== null &&
            existing.paymentReference !== suppliedPaymentReference);
        if (dirtyPaymentData) {
          throw new BadRequestException({
            message: 'Payment details can only be recorded on a paid expense',
            errors: { status: ['Payment details can only be recorded on a paid expense'] },
          });
        }
      }

      if (suppliedPaidAt !== undefined) data.paidAt = suppliedPaidAt;
      if (suppliedPaymentMethod !== undefined) data.paymentMethod = suppliedPaymentMethod;
      if (suppliedPaymentReference !== undefined) data.paymentReference = suppliedPaymentReference;

      const updated = await transaction.expense.update({
        where: { id: BigInt(id) },
        data,
      });
      return this.mapExpense(updated);
    });
  }

  async softDelete(id: number): Promise<void> {
    const result = await this.prisma.expense.updateMany({
      where: { id: BigInt(id), deletedAt: null },
      data: { deletedAt: new Date() },
    });
    if (result.count === 0) throw new NotFoundException(`Expense with ID ${id} not found`);
  }

  async markOverdue(now = new Date()): Promise<{ updated: number }> {
    const dateParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: process.env.APP_TIMEZONE || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const localDate = `${dateParts.find(part => part.type === 'year')?.value}-${dateParts.find(part => part.type === 'month')?.value}-${dateParts.find(part => part.type === 'day')?.value}`;
    const today = new Date(`${localDate}T00:00:00.000Z`);
    const result = await this.prisma.expense.updateMany({
      where: {
        deletedAt: null,
        status: ExpenseStatus.PENDING,
        dueDate: { lt: today },
      },
      data: { status: ExpenseStatus.OVERDUE },
    });
    return { updated: result.count };
  }

  async scheduleDailyOverdueMarking(): Promise<void> {
    await this.expensesQueue.add(
      'mark-expenses-overdue',
      {},
      {
        jobId: 'daily-expense-overdue-marking',
        repeat: { pattern: '0 0 * * *', tz: process.env.APP_TIMEZONE || 'UTC' },
        removeOnComplete: 10,
        removeOnFail: 50,
      }
    );
  }

  private parseFilters(params: ExpenseIndexParams): ExpenseFilterParams {
    const filters: Record<string, unknown> = {};
    if (params.filter !== undefined) {
      if (!params.filter || typeof params.filter !== 'object' || Array.isArray(params.filter)) {
        throw new BadRequestException('filter must be an object');
      }
      Object.assign(filters, params.filter);
    }

    for (const [key, value] of Object.entries(params)) {
      const match = /^filter\[([^\]]+)\](?:\[([^\]]+)\])?$/.exec(key);
      if (!match) continue;
      const [, name, child] = match;
      if (child) {
        const nested =
          filters[name] && typeof filters[name] === 'object'
            ? (filters[name] as Record<string, unknown>)
            : {};
        nested[child] = value;
        filters[name] = nested;
      } else {
        filters[name] = value;
      }
    }

    const allowed = new Set(['status', 'category', 'date', 'created_at', 'createdAt']);
    for (const [key, value] of Object.entries(filters)) {
      if (!allowed.has(key)) throw new BadRequestException(`filter[${key}] is not allowed`);
      if (key === 'date' || key === 'created_at' || key === 'createdAt') {
        if (
          typeof value !== 'string' &&
          (!value || typeof value !== 'object' || Array.isArray(value))
        ) {
          throw new BadRequestException(`filter[${key}] must be a date or date range`);
        }
        filters[key] = value as ExpenseFilterValue;
      } else {
        filters[key] = this.parseOptionalString(value, `filter[${key}]`);
      }
    }
    return filters as ExpenseFilterParams;
  }

  private parseSort(input: unknown): Prisma.ExpenseOrderByWithRelationInput[] {
    const sort = this.parseOptionalString(input, 'sort')?.trim();
    if (!sort) return [{ id: 'desc' }];

    return sort.split(',').map(part => {
      const value = part.trim();
      const descendingPrefix = value.startsWith('-');
      const [rawField, rawDirection] = (descendingPrefix ? value.slice(1) : value).split(':');
      const field = sortableFields[rawField];
      if (!field || (rawDirection && !['asc', 'desc'].includes(rawDirection.toLowerCase()))) {
        throw new BadRequestException(`sort field "${rawField}" is not allowed`);
      }
      const direction = rawDirection
        ? rawDirection.toLowerCase()
        : descendingPrefix
          ? 'desc'
          : 'asc';
      return { [field]: direction } as Prisma.ExpenseOrderByWithRelationInput;
    });
  }

  private makeDateFilter(
    input: ExpenseDateRange,
    dateOnly: boolean
  ): Prisma.DateTimeFilter<'Expense'> {
    const bounds = this.parseDateRange(input, dateOnly);
    const filter: Prisma.DateTimeFilter<'Expense'> = {};
    if (bounds.from) filter.gte = bounds.from;
    if (bounds.to) filter.lte = bounds.to;
    return filter;
  }

  private parseDateRange(input: ExpenseDateRange, dateOnly: boolean): { from?: Date; to?: Date } {
    let from: string | undefined;
    let to: string | undefined;
    if (typeof input === 'string') {
      const value = input.trim();
      if (!value) return {};
      if (value.includes('..')) {
        const parts = value.split('..');
        if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
          throw new BadRequestException('Date ranges must use from..to');
        }
        [from, to] = parts.map(part => part.trim());
      } else {
        from = value;
        to = value;
      }
    } else {
      const range = input as { from?: string; to?: string };
      if (Object.keys(range).some(key => key !== 'from' && key !== 'to')) {
        throw new BadRequestException('Date ranges may only contain from and to');
      }
      if (
        (range.from !== undefined && typeof range.from !== 'string') ||
        (range.to !== undefined && typeof range.to !== 'string')
      ) {
        throw new BadRequestException('Date range bounds must be strings');
      }
      from = range.from;
      to = range.to;
    }

    const start = from ? this.parseDateBound(from, dateOnly, false) : undefined;
    const end = to ? this.parseDateBound(to, dateOnly, true) : undefined;
    if (start && end && start > end) {
      throw new BadRequestException('Date range start must not be after its end');
    }
    return { from: start, to: end };
  }

  private parseDateBound(value: string, dateOnly: boolean, endOfDay: boolean): Date {
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(value);
    if (validDate) {
      const date = new Date(`${value}T00:00:00.000Z`);
      if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        throw new BadRequestException('Invalid date filter');
      }
    }
    const parsed = new Date(
      dateOnly && validDate && endOfDay
        ? `${value}T23:59:59.999Z`
        : dateOnly && validDate
          ? `${value}T00:00:00.000Z`
          : value
    );
    if (Number.isNaN(parsed.getTime())) throw new BadRequestException('Invalid date filter');
    return parsed;
  }

  private parseTrashed(value: unknown): TrashedFilter {
    if (value === undefined || value === null || value === '') return 'without';
    const trashed = this.parseOptionalString(value, 'trashed');
    if (trashed !== 'with' && trashed !== 'only' && trashed !== 'without') {
      throw new BadRequestException('trashed must be with, only, or without');
    }
    return trashed;
  }

  private validateIncludes(value: unknown): void {
    const include = this.parseOptionalString(value, 'include')?.trim();
    if (include) throw new BadRequestException('No expense relations are available to include');
  }

  private parsePositiveInteger(value: unknown, fallback: number, field: string): number {
    if (value === undefined || value === null || value === '') return fallback;
    if (typeof value !== 'string' && typeof value !== 'number') {
      throw new BadRequestException(`${field} must be a positive integer`);
    }
    const parsed = typeof value === 'number' ? value : Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      throw new BadRequestException(`${field} must be a positive integer`);
    }
    return parsed;
  }

  private parseOptionalString(value: unknown, field: string): string | undefined {
    if (value === undefined || value === null) return undefined;
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
      throw new BadRequestException(`${field} must be a scalar value`);
    }
    return String(value);
  }

  private toStoredStatus(value?: string | null): ExpenseStatus | undefined {
    if (value == null || value === '') return undefined;
    switch (value.toLowerCase()) {
      case 'pending':
        return ExpenseStatus.PENDING;
      case 'paid':
        return ExpenseStatus.PAID;
      case 'overdue':
        return ExpenseStatus.OVERDUE;
      default:
        throw new BadRequestException(`Expense status "${value}" is not supported`);
    }
  }

  private parsePaymentMethod(value?: ExpensePaymentMethodInput | string | null): string | null {
    if (value == null || value === '') return null;
    if (!paymentMethods.has(value)) {
      throw new BadRequestException(`Payment method "${value}" is not supported`);
    }
    return value;
  }

  private parsePaidAt(value?: string | null): Date | null {
    return value == null ? null : this.parseDate(value, 'paidAt');
  }

  private parseDate(value: string, field: string): Date {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime()))
      throw new BadRequestException(`${field} must be a valid date`);
    return parsed;
  }

  private sameInstant(left: Date | null, right: Date | null): boolean {
    return left?.getTime() === right?.getTime();
  }

  private mapExpense(expense: Expense): ExpenseResponse {
    return {
      id: Number(expense.id),
      name: expense.name,
      amount: Number(expense.amount),
      date: expense.date,
      dueDate: expense.dueDate,
      paidAt: expense.paidAt,
      category: expense.category || null,
      status: expense.status.toLowerCase() as ExpenseStatusValue,
      vendor: expense.vendor,
      paymentMethod: expense.paymentMethod,
      paymentReference: expense.paymentReference,
      notes: expense.notes,
      createdAt: expense.createdAt,
      updatedAt: expense.updatedAt,
      deletedAt: expense.deletedAt,
    };
  }
}
