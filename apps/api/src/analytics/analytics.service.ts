import { Injectable } from '@nestjs/common';
import { InvoiceTransactionType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsDateRange } from './analytics-date-range';

type AnalyticsMetrics = {
  net_revenue: number;
  collected: number;
  refunds: number;
  discounts: number;
  outstanding: number;
  expenses: number;
  profit: number;
};

function amount(value: Prisma.Decimal | number | null | undefined): number {
  return Number(value ?? 0);
}

function round(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function businessDate(value: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value);
  return `${parts.find(part => part.type === 'year')?.value}-${parts.find(part => part.type === 'month')?.value}-${parts.find(part => part.type === 'day')?.value}`;
}

function businessMonth(value: Date, timezone: string): string {
  return businessDate(value, timezone).slice(0, 7);
}

function sumByDate(
  rows: Array<{ date: Date; value: number }>,
  timezone: string,
  monthly = false
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const row of rows) {
    const key = monthly ? businessMonth(row.date, timezone) : businessDate(row.date, timezone);
    result[key] = round((result[key] ?? 0) + row.value);
  }
  return Object.fromEntries(
    Object.entries(result).sort(([left], [right]) => left.localeCompare(right))
  );
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async financialMetrics(range: AnalyticsDateRange): Promise<AnalyticsMetrics> {
    const invoiceWhere = {
      date: {
        gte: new Date(range.startDate),
        lt: new Date(`${addOneDay(range.endDate)}T00:00:00.000Z`),
      },
      deletedAt: null,
      status: { not: 'CANCELLED' as const },
    };
    const [invoiceTotals, transactions, revenueRefunds, outstanding, expenses] = await Promise.all([
      this.prisma.invoice.aggregate({
        where: invoiceWhere,
        _sum: { totalAmount: true, discountAmount: true },
      }),
      this.prisma.invoiceTransaction.findMany({
        where: {
          deletedAt: null,
          occurredAt: { gte: range.utcStart, lt: range.utcEnd },
        },
        select: { type: true, amount: true },
      }),
      this.prisma.invoiceTransaction.aggregate({
        where: {
          deletedAt: null,
          type: InvoiceTransactionType.REFUND,
          occurredAt: { lt: range.utcEnd },
          invoice: { is: invoiceWhere },
        },
        _sum: { amount: true },
      }),
      this.prisma.invoice.aggregate({
        where: {
          deletedAt: null,
          date: { lte: new Date(`${businessDate(new Date(), range.timezone)}T00:00:00.000Z`) },
          dueAmount: { gt: 0 },
          status: { in: ['ISSUED', 'PARTIAL', 'OVERDUE'] },
        },
        _sum: { dueAmount: true },
      }),
      this.paidExpenses(range),
    ]);

    const payments = transactions
      .filter(row => row.type === InvoiceTransactionType.PAYMENT)
      .reduce((total, row) => total + amount(row.amount), 0);
    const refunds = transactions
      .filter(row => row.type === InvoiceTransactionType.REFUND)
      .reduce((total, row) => total + amount(row.amount), 0);
    const collected = round(payments - refunds);
    const expenseTotal = round(expenses.reduce((total, row) => total + amount(row.amount), 0));
    return {
      net_revenue: round(
        Math.max(amount(invoiceTotals._sum.totalAmount) - amount(revenueRefunds._sum.amount), 0)
      ),
      collected,
      refunds: round(refunds),
      discounts: round(amount(invoiceTotals._sum.discountAmount)),
      outstanding: round(amount(outstanding._sum.dueAmount)),
      expenses: expenseTotal,
      profit: round(collected - expenseTotal),
    };
  }

  async membershipMetrics(range: AnalyticsDateRange) {
    const start = range.utcStart;
    const end = range.utcEnd;
    const [activeMembers, newSignups, renewals, expiredNotRenewed] = await Promise.all([
      this.prisma.member.count({
        where: {
          deletedAt: null,
          subscriptions: {
            some: {
              deletedAt: null,
              startDate: { lte: new Date(`${range.endDate}T00:00:00.000Z`) },
              endDate: { gte: new Date(`${range.endDate}T00:00:00.000Z`) },
            },
          },
        },
      }),
      this.prisma.member.count({ where: { deletedAt: null, createdAt: { gte: start, lt: end } } }),
      this.prisma.subscription.count({
        where: {
          deletedAt: null,
          renewedFromSubscriptionId: { not: null },
          startDate: {
            gte: new Date(range.startDate),
            lt: new Date(`${addOneDay(range.endDate)}T00:00:00.000Z`),
          },
        },
      }),
      this.prisma.subscription.count({
        where: {
          deletedAt: null,
          endDate: {
            gte: new Date(range.startDate),
            lt: new Date(`${addOneDay(range.endDate)}T00:00:00.000Z`),
          },
          renewals: { none: { deletedAt: null } },
        },
      }),
    ]);
    return {
      active_members: activeMembers,
      new_signups: newSignups,
      renewals,
      expired_not_renewed: expiredNotRenewed,
    };
  }

  async cashflowTrend(range: AnalyticsDateRange) {
    const days =
      Math.round((Date.parse(range.endDate) - Date.parse(range.startDate)) / 86_400_000) + 1;
    const monthly = days > 31;
    const [transactions, expenses] = await Promise.all([
      this.prisma.invoiceTransaction.findMany({
        where: { deletedAt: null, occurredAt: { gte: range.utcStart, lt: range.utcEnd } },
        select: { type: true, amount: true, occurredAt: true },
      }),
      this.paidExpenses(range),
    ]);
    const collectedSeries = sumByDate(
      transactions.map(row => ({
        date: row.occurredAt,
        value: (row.type === InvoiceTransactionType.PAYMENT ? 1 : -1) * amount(row.amount),
      })),
      range.timezone,
      monthly
    );
    const expenseSeries = sumByDate(
      expenses.map(row => ({ date: row.paidAt as Date, value: amount(row.amount) })),
      range.timezone,
      monthly
    );
    const labels = [
      ...new Set([...Object.keys(collectedSeries), ...Object.keys(expenseSeries)]),
    ].sort();
    return {
      grouping: monthly ? 'month' : 'day',
      labels,
      series: {
        collected: labels.map(label => collectedSeries[label] ?? 0),
        expenses: labels.map(label => expenseSeries[label] ?? 0),
      },
    };
  }

  async expenseCategories(range: AnalyticsDateRange, limit = 10) {
    const rows = await this.prisma.expense.groupBy({
      by: ['category'],
      where: {
        deletedAt: null,
        status: 'PAID',
        paidAt: { gte: range.utcStart, lt: range.utcEnd },
      },
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'desc' } },
      take: limit,
    });
    return rows.map(row => ({
      key: `expense-category:${row.category}`,
      category: row.category,
      total: amount(row._sum.amount),
    }));
  }

  async topPlans(range: AnalyticsDateRange, limit = 5) {
    const [plans, transactions] = await Promise.all([
      this.prisma.plan.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          name: true,
          subscriptions: { where: { deletedAt: null }, select: { id: true } },
        },
      }),
      this.prisma.invoiceTransaction.findMany({
        where: {
          deletedAt: null,
          occurredAt: { gte: range.utcStart, lt: range.utcEnd },
          invoice: {
            is: {
              deletedAt: null,
              subscription: { is: { deletedAt: null, plan: { is: { deletedAt: null } } } },
            },
          },
        },
        select: {
          type: true,
          amount: true,
          invoice: {
            select: { subscription: { select: { planId: true } } },
          },
        },
      }),
    ]);
    const collected = new Map<string, number>();
    for (const transaction of transactions) {
      const planId = transaction.invoice?.subscription?.planId;
      if (planId === undefined) continue;
      const key = planId.toString();
      const sign = transaction.type === InvoiceTransactionType.PAYMENT ? 1 : -1;
      collected.set(key, round((collected.get(key) ?? 0) + sign * amount(transaction.amount)));
    }
    return plans
      .map(plan => ({
        key: `plan:${plan.id.toString()}`,
        plan_id: Number(plan.id),
        plan_name: plan.name ?? '',
        collected: collected.get(plan.id.toString()) ?? 0,
        subscriptions: plan.subscriptions.length,
      }))
      .sort((left, right) => right.collected - left.collected)
      .slice(0, limit);
  }

  async recentTransactions(range: AnalyticsDateRange | undefined, limit: number) {
    const rows = await this.prisma.invoiceTransaction.findMany({
      where: {
        deletedAt: null,
        ...(range ? { occurredAt: { gte: range.utcStart, lt: range.utcEnd } } : {}),
        invoice: { is: { deletedAt: null } },
      },
      include: { invoice: true },
      orderBy: { occurredAt: 'desc' },
      take: limit,
    });
    return rows.map(row => ({
      id: Number(row.id),
      invoice_id: Number(row.invoiceId),
      type: row.type.toLowerCase(),
      amount: amount(row.amount),
      occurred_at: row.occurredAt.toISOString(),
      payment_method: row.paymentMethod,
      note: row.note,
      reference_id: row.referenceId,
      created_by: row.createdById === null ? null : Number(row.createdById),
      created_at: row.createdAt.toISOString(),
      updated_at: row.updatedAt.toISOString(),
    }));
  }

  private paidExpenses(range: AnalyticsDateRange) {
    return this.prisma.expense.findMany({
      where: {
        deletedAt: null,
        status: 'PAID',
        paidAt: { gte: range.utcStart, lt: range.utcEnd },
      },
      select: { amount: true, paidAt: true },
    });
  }
}

function addOneDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`;
}
