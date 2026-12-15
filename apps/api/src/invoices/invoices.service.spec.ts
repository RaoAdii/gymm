import { NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { InvoiceStatus, InvoiceTransactionType } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service';
import type { SettingsService } from '../settings/settings.service';
import { InvoicesService } from './invoices.service';

const date = new Date('2026-03-01T00:00:00.000Z');
type MockFunction = ReturnType<typeof vi.fn>;
type MockModel = Record<string, MockFunction>;

function makeInvoice(overrides: Record<string, unknown> = {}) {
  return {
    id: 8n,
    number: 'INV-202603-0001',
    subscriptionId: 4n,
    memberId: 2n,
    date,
    dueDate: new Date('2026-03-08T00:00:00.000Z'),
    paymentMethod: null,
    discount: null,
    tax: 0,
    discountAmount: null,
    discountNote: null,
    paidAmount: 0,
    totalAmount: 100,
    dueAmount: 100,
    subscriptionFee: 100,
    status: InvoiceStatus.ISSUED,
    issuedAt: date,
    paidAt: null,
    createdAt: date,
    updatedAt: date,
    deletedAt: null,
    subscription: {
      id: 4n,
      member: {
        id: 2n,
        code: 'M-2',
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.test',
      },
      plan: { id: 3n, code: 'P-3', name: 'Monthly', amount: 100, days: 30 },
    },
    ...overrides,
  };
}

function makeTransaction(overrides: Record<string, unknown> = {}) {
  return {
    id: 12n,
    invoiceId: 8n,
    type: InvoiceTransactionType.PAYMENT,
    amount: 40,
    occurredAt: date,
    paymentMethod: 'cash',
    note: null,
    referenceId: null,
    createdById: null,
    submissionKey: null,
    createdAt: date,
    updatedAt: date,
    deletedAt: null,
    ...overrides,
  };
}

describe('InvoicesService', () => {
  let service: InvoicesService;
  let prisma: {
    invoice: MockModel;
    invoiceTransaction: MockModel;
    subscription: { findFirst: MockFunction };
    $transaction: MockFunction;
  };
  let transactionClient: {
    $queryRaw: MockFunction;
    invoice: MockModel;
    invoiceTransaction: MockModel;
  };
  let settingsService: {
    get: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    const invoiceModel = {
      aggregate: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    };
    const transactionModel = {
      aggregate: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    };
    transactionClient = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      invoice: invoiceModel,
      invoiceTransaction: transactionModel,
    };
    prisma = {
      invoice: invoiceModel,
      invoiceTransaction: transactionModel,
      subscription: { findFirst: vi.fn() },
      $transaction: vi.fn((callback: (tx: unknown) => unknown) => callback(transactionClient)),
    };
    settingsService = {
      get: vi.fn().mockResolvedValue({ charges: { taxes: 0, discounts: [] } }),
      update: vi.fn().mockResolvedValue(undefined),
    };
    service = new InvoicesService(
      prisma as unknown as PrismaService,
      settingsService as unknown as SettingsService
    );
  });

  it('filters and paginates invoices while exposing the legacy snake-case contract', async () => {
    prisma.invoice.findMany.mockResolvedValue([makeInvoice()]);
    prisma.invoice.count.mockResolvedValue(1);

    const result = await service.findAll({
      q: 'INV',
      page: '2',
      per_page: '10',
      sort: '-date',
      trashed: 'without',
      filter: { status: 'issued', subscription_id: '4', date: '2026-03-01..2026-03-05' },
    });

    expect(prisma.invoice.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          deletedAt: null,
          status: InvoiceStatus.ISSUED,
          subscriptionId: 4n,
          OR: [{ number: { contains: 'INV' } }, { discountNote: { contains: 'INV' } }],
        }),
        orderBy: [{ date: 'desc' }],
        skip: 10,
        take: 10,
      })
    );
    expect(result.meta).toEqual({ total: 1, page: 2, perPage: 10, lastPage: 1 });
    expect(result.data[0]).toMatchObject({
      id: 8,
      subscription_id: 4,
      date: '2026-03-01',
      status: 'issued',
      total_amount: 100,
      subscription: { member: { name: 'Ada Lovelace' } },
    });
  });

  it('computes create totals from settings without fabricating a payment', async () => {
    prisma.subscription.findFirst.mockResolvedValue({
      id: 4n,
      memberId: 2n,
      subscriptionFee: 100,
      plan: { amount: 120 },
    });
    prisma.invoice.create.mockImplementation((args: { data: Record<string, unknown> }) =>
      Promise.resolve(makeInvoice({ ...args.data, id: 8n }))
    );
    settingsService.get.mockResolvedValue({ charges: { taxes: 10, discounts: [10] } });

    await service.create({
      subscription_id: 4,
      number: 'MANUAL-1',
      date: '2026-03-01',
      discount: 10,
    });

    expect(prisma.invoice.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          subscriptionId: 4n,
          memberId: 2n,
          subscriptionFee: 100,
          tax: 10,
          discount: 10,
          discountAmount: 10,
          totalAmount: 100,
          paidAmount: 0,
          dueAmount: 100,
          status: InvoiceStatus.ISSUED,
        }),
      })
    );
    expect(transactionClient.invoiceTransaction.create).not.toHaveBeenCalled();
  });

  it('uses the configured invoice prefix and reserves the next settings/database number', async () => {
    prisma.subscription.findFirst.mockResolvedValue({
      id: 4n,
      memberId: 2n,
      subscriptionFee: 100,
    });
    prisma.invoice.findMany.mockResolvedValue([{ number: 'GYM-8' }, { number: 'GYM-10' }]);
    prisma.invoice.create.mockImplementation((args: { data: Record<string, unknown> }) =>
      Promise.resolve(makeInvoice({ ...args.data, id: 8n }))
    );
    settingsService.get.mockResolvedValue({
      invoice: { prefix: 'GYM', last_number: 9 },
      charges: { taxes: 0, discounts: [] },
    });

    await service.create({ subscription_id: 4, date: '2026-03-01' });

    expect(prisma.invoice.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ number: 'GYM-11' }) })
    );
    expect(settingsService.update).toHaveBeenCalledWith({
      invoice: { prefix: 'GYM', last_number: 11 },
    });
  });

  it('records an initial create-time balance as a payment ledger entry', async () => {
    prisma.subscription.findFirst.mockResolvedValue({
      id: 4n,
      memberId: 2n,
      subscriptionFee: 100,
      plan: { amount: 120 },
    });
    prisma.invoice.create.mockResolvedValue(makeInvoice({ paymentMethod: 'cash' }));
    transactionClient.invoiceTransaction.create.mockResolvedValue(
      makeTransaction({ amount: 30, note: 'Initial payment', createdById: 5n })
    );
    transactionClient.invoiceTransaction.aggregate
      .mockResolvedValueOnce({ _sum: { amount: 30 } })
      .mockResolvedValueOnce({ _sum: { amount: null } });
    transactionClient.invoice.update.mockImplementation((args: { data: Record<string, unknown> }) =>
      Promise.resolve(makeInvoice({ ...args.data, paidAmount: 30 }))
    );

    await service.create(
      {
        subscription_id: 4,
        number: 'MANUAL-2',
        date: '2026-03-01',
        payment_method: 'cash',
        paid_amount: 30,
      },
      5
    );

    expect(transactionClient.invoiceTransaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        invoiceId: 8n,
        type: InvoiceTransactionType.PAYMENT,
        amount: 30,
        paymentMethod: 'cash',
        note: 'Initial payment',
        createdById: 5n,
      }),
    });
    expect(transactionClient.invoice.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ paidAmount: 30, dueAmount: 70 }),
      })
    );
  });

  it('keeps the subscription fee immutable and derives balances from transactions', async () => {
    prisma.invoice.findFirst.mockResolvedValue(makeInvoice());
    transactionClient.invoiceTransaction.aggregate.mockResolvedValue({ _sum: { amount: null } });
    prisma.invoice.update.mockImplementation((args: { data: Record<string, unknown> }) =>
      Promise.resolve(makeInvoice({ ...args.data, subscriptionFee: 100 }))
    );

    await service.update(8, { discount_amount: 5 });

    const updateData = prisma.invoice.update.mock.calls[0][0].data;
    expect(updateData).not.toHaveProperty('subscriptionFee');
    expect(updateData).toMatchObject({
      totalAmount: 95,
      discountAmount: 5,
      paidAmount: 0,
      dueAmount: 95,
    });
    await service.update(8, { subscription_fee: 1, paid_amount: 10 });
    const latestUpdate = prisma.invoice.update.mock.calls[1][0].data;
    expect(latestUpdate).not.toHaveProperty('subscriptionFee');
    expect(latestUpdate.paidAmount).toBe(0);
  });

  it('records idempotent payments only through the transaction ledger and rejects precision errors', async () => {
    transactionClient.invoice.findFirst.mockResolvedValue(makeInvoice());
    transactionClient.invoiceTransaction.findFirst.mockResolvedValue(null);
    transactionClient.invoiceTransaction.aggregate
      .mockResolvedValueOnce({ _sum: { amount: null } })
      .mockResolvedValueOnce({ _sum: { amount: null } })
      .mockResolvedValueOnce({ _sum: { amount: 40 } })
      .mockResolvedValueOnce({ _sum: { amount: null } });
    transactionClient.invoiceTransaction.create.mockResolvedValue(makeTransaction());

    const created = await service.recordTransaction(
      8,
      { type: 'payment', amount: 40, payment_method: 'cash' },
      'request-1'
    );
    expect(created).toMatchObject({ replayed: false, data: { type: 'payment', amount: 40 } });
    expect(transactionClient.invoice.update).toHaveBeenCalledWith({
      where: { id: 8n },
      data: expect.objectContaining({
        paidAmount: 40,
        dueAmount: 60,
        status: InvoiceStatus.OVERDUE,
      }),
    });

    transactionClient.invoiceTransaction.findFirst.mockResolvedValue(makeTransaction());
    const replay = await service.recordTransaction(
      8,
      { type: 'payment', amount: 40, payment_method: 'cash' },
      'request-1'
    );
    expect(replay.replayed).toBe(true);

    await expect(
      service.recordTransaction(8, { type: 'payment', amount: 40.005 })
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(transactionClient.invoiceTransaction.create).toHaveBeenCalledTimes(1);
  });

  it('limits refunds to ledger-paid funds and reconciles the invoice status', async () => {
    transactionClient.invoice.findFirst.mockResolvedValue(
      makeInvoice({ paidAmount: 40, dueAmount: 60, status: InvoiceStatus.PARTIAL })
    );
    transactionClient.invoiceTransaction.aggregate
      .mockResolvedValueOnce({ _sum: { amount: 40 } })
      .mockResolvedValueOnce({ _sum: { amount: null } })
      .mockResolvedValueOnce({ _sum: { amount: 40 } })
      .mockResolvedValueOnce({ _sum: { amount: 20 } });
    transactionClient.invoiceTransaction.create.mockResolvedValue(
      makeTransaction({ type: InvoiceTransactionType.REFUND, amount: 20 })
    );

    await service.recordTransaction(8, { type: 'refund', amount: 20 });

    expect(transactionClient.invoice.update).toHaveBeenCalledWith({
      where: { id: 8n },
      data: expect.objectContaining({
        paidAmount: 20,
        dueAmount: 0,
        status: InvoiceStatus.REFUND,
      }),
    });
    transactionClient.invoiceTransaction.aggregate
      .mockResolvedValueOnce({ _sum: { amount: 40 } })
      .mockResolvedValueOnce({ _sum: { amount: 20 } });
    await expect(
      service.recordTransaction(8, { type: 'refund', amount: 21 })
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('does not render a PDF when required invoice document data is missing', async () => {
    prisma.invoice.findFirst.mockResolvedValue(
      makeInvoice({
        totalAmount: 0,
        subscription: { id: 4n, member: null, plan: null },
      })
    );

    await expect(service.renderPdf(8)).rejects.toMatchObject({
      status: 422,
      response: {
        message: 'Invoice can’t be generated.',
        missing: expect.arrayContaining(['Member', 'Total amount']),
      },
    } satisfies Partial<UnprocessableEntityException>);
  });

  it('renders a downloadable PDF with the invoice filename', async () => {
    prisma.invoice.findFirst.mockResolvedValue(makeInvoice());

    const pdf = await service.renderPdf(8);

    expect(pdf.filename).toBe('invoice-INV-202603-0001.pdf');
    expect(pdf.bytes.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('only restores and force-deletes soft-deleted invoices', async () => {
    prisma.invoice.updateMany.mockResolvedValue({ count: 0 });
    prisma.invoice.deleteMany.mockResolvedValue({ count: 0 });
    await expect(service.restore(8)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.forceDelete(8)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.invoice.deleteMany).toHaveBeenCalledWith({
      where: { id: 8n, deletedAt: { not: null } },
    });
  });

  it('soft-deletes, restores, and force-deletes only when appropriate', async () => {
    prisma.invoice.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 1 });
    prisma.invoice.deleteMany.mockResolvedValue({ count: 1 });
    prisma.invoice.findFirst.mockResolvedValue(makeInvoice());

    await service.softDelete(8);
    const restored = await service.restore(8);
    await service.forceDelete(8);

    expect(prisma.invoice.updateMany).toHaveBeenNthCalledWith(1, {
      where: { id: 8n, deletedAt: null },
      data: { deletedAt: expect.any(Date) },
    });
    expect(prisma.invoice.updateMany).toHaveBeenNthCalledWith(2, {
      where: { id: 8n, deletedAt: { not: null } },
      data: { deletedAt: null },
    });
    expect(restored.id).toBe(8);
    expect(prisma.invoice.deleteMany).toHaveBeenCalledWith({
      where: { id: 8n, deletedAt: { not: null } },
    });
  });
});
