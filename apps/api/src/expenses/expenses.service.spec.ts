import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ExpenseStatus } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { ExpensesService } from './expenses.service';

function makeExpense(overrides: Record<string, unknown> = {}) {
  return {
    id: 1n,
    name: 'Rent',
    amount: { toString: () => '100.00' },
    date: new Date('2026-03-01T00:00:00.000Z'),
    dueDate: null,
    paidAt: null,
    category: 'rent',
    status: ExpenseStatus.PENDING,
    vendor: null,
    paymentMethod: null,
    paymentReference: null,
    notes: null,
    receiptPath: null,
    createdAt: new Date('2026-03-01T00:00:00.000Z'),
    updatedAt: new Date('2026-03-01T00:00:00.000Z'),
    deletedAt: null,
    ...overrides,
  };
}

describe('ExpensesService', () => {
  let service: ExpensesService;
  let prisma: {
    expense: Record<string, ReturnType<typeof vi.fn>>;
    $transaction: ReturnType<typeof vi.fn>;
  };
  const expensesQueue = { add: vi.fn() };

  beforeEach(() => {
    prisma = {
      expense: {
        create: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation((callback: (transaction: unknown) => unknown) =>
      callback({
        $queryRaw: vi.fn().mockResolvedValue([]),
        expense: prisma.expense,
      })
    );
    service = new ExpensesService(prisma as unknown as PrismaService, expensesQueue as never);
    expensesQueue.add.mockReset();
  });

  it('rejects null values for required fields in create and partial updates', async () => {
    const createErrors = await validate(
      plainToInstance(CreateExpenseDto, {
        name: 'Rent',
        amount: null,
        date: '2026-03-01',
      })
    );
    const updateErrors = await validate(
      plainToInstance(UpdateExpenseDto, { amount: null, date: null })
    );

    expect(createErrors.map(error => error.property)).toContain('amount');
    expect(updateErrors.map(error => error.property)).toEqual(
      expect.arrayContaining(['amount', 'date'])
    );
  });

  it('rejects negative expense amounts in create and update', async () => {
    await expect(
      service.create({ name: 'Rent', amount: -1, date: '2026-03-01' })
    ).rejects.toBeInstanceOf(BadRequestException);
    prisma.expense.findFirst.mockResolvedValue(makeExpense());
    await expect(service.update(1, { amount: -1 })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.expense.create).not.toHaveBeenCalled();
    expect(prisma.expense.update).not.toHaveBeenCalled();
  });

  it('applies allowlisted query filters, range dates, sorting, and pagination', async () => {
    prisma.expense.findMany.mockResolvedValue([]);
    prisma.expense.count.mockResolvedValue(0);

    const result = await service.findAll({
      q: 'rent',
      page: '2',
      per_page: '25',
      sort: '-date,amount:asc',
      trashed: 'only',
      filter: {
        status: 'pending',
        category: 'rent',
        date: '2026-03-01..2026-03-31',
        created_at: { from: '2026-03-01', to: '2026-03-31' },
      },
    });

    const query = prisma.expense.findMany.mock.calls[0][0];
    expect(query.where).toMatchObject({
      deletedAt: { not: null },
      status: ExpenseStatus.PENDING,
      category: 'rent',
      OR: [
        { name: { contains: 'rent' } },
        { category: { contains: 'rent' } },
        { vendor: { contains: 'rent' } },
        { notes: { contains: 'rent' } },
      ],
    });
    expect(query.where.date.gte.toISOString()).toBe('2026-03-01T00:00:00.000Z');
    expect(query.where.date.lte.toISOString()).toBe('2026-03-31T23:59:59.999Z');
    expect(query.orderBy).toEqual([{ date: 'desc' }, { amount: 'asc' }]);
    expect(query.skip).toBe(25);
    expect(query.take).toBe(25);
    expect(result.meta).toEqual({ total: 0, page: 2, perPage: 25, lastPage: 0 });
  });

  it('requires payment details when creating an already-paid expense', async () => {
    await expect(
      service.create({
        name: 'Rent',
        amount: 100,
        date: '2026-03-01',
        status: 'paid',
      })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.expense.create).not.toHaveBeenCalled();
  });

  it('stores the required payment details when creating a paid expense', async () => {
    prisma.expense.create.mockResolvedValue(
      makeExpense({
        status: ExpenseStatus.PAID,
        paidAt: new Date('2026-03-01T10:00:00.000Z'),
        paymentMethod: 'bank_transfer',
        paymentReference: 'BANK-123',
      })
    );

    await service.create({
      name: 'Rent',
      amount: 100,
      date: '2026-03-01',
      status: 'paid',
      paidAt: '2026-03-01T10:00:00.000Z',
      paymentMethod: 'bank_transfer',
      paymentReference: 'BANK-123',
    });

    expect(prisma.expense.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: ExpenseStatus.PAID,
          paidAt: new Date('2026-03-01T10:00:00.000Z'),
          paymentMethod: 'bank_transfer',
          paymentReference: 'BANK-123',
        }),
      })
    );
  });

  it('locks recorded payment details while allowing ordinary paid-expense edits', async () => {
    const paidExpense = makeExpense({
      status: ExpenseStatus.PAID,
      paidAt: new Date('2026-03-01T10:00:00.000Z'),
      paymentMethod: 'cash',
      paymentReference: 'R-1',
    });
    prisma.expense.findFirst.mockResolvedValue(paidExpense);
    prisma.expense.update.mockResolvedValue({ ...paidExpense, notes: 'Receipt filed' });

    await expect(service.update(1, { amount: 200 })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.expense.update).not.toHaveBeenCalled();

    const updated = await service.update(1, { status: 'paid', notes: 'Receipt filed' });
    expect(updated.notes).toBe('Receipt filed');
    expect(prisma.expense.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { notes: 'Receipt filed', status: ExpenseStatus.PAID } })
    );
  });

  it('marks only non-deleted pending expenses with a due date before today as overdue', async () => {
    prisma.expense.updateMany.mockResolvedValue({ count: 2 });
    const result = await service.markOverdue(new Date('2026-03-02T18:00:00.000Z'));

    expect(result).toEqual({ updated: 2 });
    expect(prisma.expense.updateMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        status: ExpenseStatus.PENDING,
        dueDate: { lt: new Date('2026-03-02T00:00:00.000Z') },
      },
      data: { status: ExpenseStatus.OVERDUE },
    });
  });

  it('does not expose soft-deleted expenses unless requested', async () => {
    prisma.expense.findFirst.mockResolvedValue(null);

    await expect(service.findOne(1)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.expense.findFirst).toHaveBeenCalledWith({
      where: { id: 1n, deletedAt: null },
    });
  });

  it('soft-deletes active expenses only', async () => {
    prisma.expense.updateMany.mockResolvedValue({ count: 1 });

    await service.softDelete(1);

    expect(prisma.expense.updateMany).toHaveBeenCalledWith({
      where: { id: 1n, deletedAt: null },
      data: { deletedAt: expect.any(Date) },
    });
  });

  it('rejects filters and includes outside the resource allowlist', async () => {
    await expect(service.findAll({ filter: { payment_method: 'cash' } })).rejects.toBeInstanceOf(
      BadRequestException
    );
    await expect(service.findAll({ include: 'vendor' })).rejects.toBeInstanceOf(
      BadRequestException
    );
    expect(prisma.expense.findMany).not.toHaveBeenCalled();
  });
});
