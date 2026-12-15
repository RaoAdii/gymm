import { InvoiceTransactionType } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { AnalyticsDateRange } from './analytics-date-range';
import { AnalyticsService } from './analytics.service';

const range: AnalyticsDateRange = {
  start: new Date('2026-02-01T00:00:00.000Z'),
  end: new Date('2026-02-28T23:59:59.999Z'),
  startDate: '2026-02-01',
  endDate: '2026-02-28',
  utcStart: new Date('2026-02-01T00:00:00.000Z'),
  utcEnd: new Date('2026-03-01T00:00:00.000Z'),
  timezone: 'UTC',
};

describe('AnalyticsService', () => {
  it('computes financial KPIs from invoice, transaction and paid-expense records', async () => {
    const prisma = {
      invoice: {
        aggregate: vi
          .fn()
          .mockResolvedValueOnce({
            _sum: { totalAmount: 1000, discountAmount: 100 },
          })
          .mockResolvedValueOnce({ _sum: { dueAmount: 250 } }),
      },
      invoiceTransaction: {
        findMany: vi.fn().mockResolvedValue([
          { type: InvoiceTransactionType.PAYMENT, amount: 600 },
          { type: InvoiceTransactionType.REFUND, amount: 100 },
        ]),
        aggregate: vi.fn().mockResolvedValue({ _sum: { amount: 50 } }),
      },
      expense: {
        findMany: vi.fn().mockResolvedValue([{ amount: 50, paidAt: new Date() }]),
      },
    } as unknown as PrismaService;
    const service = new AnalyticsService(prisma);

    await expect(service.financialMetrics(range)).resolves.toEqual({
      net_revenue: 950,
      collected: 500,
      refunds: 100,
      discounts: 100,
      outstanding: 250,
      expenses: 50,
      profit: 450,
    });
  });

  it('groups cashflow by local business day and includes refunds as negative collections', async () => {
    const prisma = {
      invoiceTransaction: {
        findMany: vi.fn().mockResolvedValue([
          {
            type: InvoiceTransactionType.PAYMENT,
            amount: 125,
            occurredAt: new Date('2026-02-12T10:00:00.000Z'),
          },
          {
            type: InvoiceTransactionType.REFUND,
            amount: 25,
            occurredAt: new Date('2026-02-12T13:00:00.000Z'),
          },
        ]),
      },
      expense: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ amount: 20, paidAt: new Date('2026-02-12T16:00:00.000Z') }]),
      },
    } as unknown as PrismaService;

    await expect(new AnalyticsService(prisma).cashflowTrend(range)).resolves.toEqual({
      grouping: 'day',
      labels: ['2026-02-12'],
      series: { collected: [100], expenses: [20] },
    });
  });
});
