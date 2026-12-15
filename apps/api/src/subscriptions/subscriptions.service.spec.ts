import { BadRequestException, ConflictException } from '@nestjs/common';
import { SubscriptionStatus } from '@prisma/client';
import type { Queue } from 'bullmq';
import type { SettingsService } from '../settings/settings.service';
import type { PrismaService } from '../prisma/prisma.service';
import { SubscriptionsService } from './subscriptions.service';
import type { RenewSubscriptionDto } from './dto/renew-subscription.dto';

type QueryWhere = {
  id?: bigint;
  renewedFromSubscriptionId?: bigint;
  memberId?: bigint;
  [key: string]: unknown;
};

type MockPrisma = {
  $transaction: ReturnType<typeof vi.fn>;
  subscription: Record<string, ReturnType<typeof vi.fn>>;
  plan: Record<string, ReturnType<typeof vi.fn>>;
  invoice: Record<string, ReturnType<typeof vi.fn>>;
};

const fixedNow = new Date('2026-02-11T19:00:00.000Z');

function subscription(overrides: Record<string, unknown> = {}) {
  return {
    id: 1n,
    memberId: 7n,
    planId: 2n,
    startDate: new Date('2026-01-01T00:00:00.000Z'),
    endDate: new Date('2026-02-19T00:00:00.000Z'),
    status: SubscriptionStatus.EXPIRING,
    autoRenew: false,
    subscriptionFee: 500,
    renewedFromSubscriptionId: null,
    createdAt: fixedNow,
    updatedAt: fixedNow,
    deletedAt: null,
    ...overrides,
  };
}

function createService(
  options: {
    record?: Record<string, unknown>;
    records?: Record<string, unknown>[];
    plan?: Record<string, unknown>;
    settings?: Record<string, unknown>;
  } = {}
) {
  const record = subscription(options.record);
  const renewed = subscription({
    ...record,
    id: 2n,
    ...({} as Record<string, unknown>),
  });
  const invoice = {
    id: 3n,
    number: 'INV-202602-0001',
    subscriptionId: 2n,
    memberId: 7n,
    date: new Date('2026-02-20T00:00:00.000Z'),
    dueDate: new Date('2026-02-25T00:00:00.000Z'),
    paymentMethod: 'cash',
    discount: 10,
    tax: 50,
    discountAmount: 100,
    discountNote: 'Member offer',
    paidAmount: 120,
    totalAmount: 950,
    dueAmount: 830,
    subscriptionFee: 1000,
    status: 'ISSUED',
    issuedAt: fixedNow,
    createdAt: fixedNow,
    updatedAt: fixedNow,
    deletedAt: null,
  };

  const prisma = {} as MockPrisma;
  let createdSubscription: Record<string, unknown> | null = null;
  prisma.$transaction = vi.fn((callback: (tx: unknown) => unknown) =>
    Promise.resolve(callback(prisma))
  );
  prisma.subscription = {
    findFirst: vi.fn(({ where }: { where: QueryWhere }) =>
      Promise.resolve(where.id !== undefined ? record : null)
    ),
    findUnique: vi.fn(() =>
      Promise.resolve({
        ...(createdSubscription ?? renewed),
        member: null,
        plan: null,
      })
    ),
    create: vi.fn(({ data }: { data: Record<string, unknown> }) => {
      createdSubscription = { ...renewed, ...data, id: 2n };
      return Promise.resolve(createdSubscription);
    }),
    update: vi.fn(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ ...record, ...data })
    ),
    findMany: vi.fn(() => Promise.resolve(options.records ?? [])),
  };
  prisma.plan = {
    findFirst: vi.fn(() => Promise.resolve(options.plan ?? { id: 4n, amount: 1000, days: 30 })),
  };
  prisma.invoice = {
    findFirst: vi.fn(() => Promise.resolve(null)),
    create: vi.fn(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ ...invoice, ...data, id: 3n })
    ),
  };

  const settingsService = {
    get: vi.fn(() =>
      Promise.resolve(
        options.settings ?? {
          general: { timezone: 'Asia/Kolkata' },
          subscriptions: { expiring_days: 7 },
          charges: { taxes: 5 },
        }
      )
    ),
  };
  const service = new SubscriptionsService(
    prisma as unknown as PrismaService,
    {} as never,
    { add: vi.fn() } as unknown as Queue,
    settingsService as unknown as SettingsService
  );
  return { service, prisma, settingsService, record };
}

describe('SubscriptionsService renewal and scheduled status behavior', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(fixedNow);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('uses the requested plan and dates and persists optional invoice fields atomically', async () => {
    const { service, prisma } = createService();
    const input: RenewSubscriptionDto = {
      planId: 4,
      startDate: '2026-02-20',
      endDate: '2026-03-21',
      invoice: {
        number: 'RENEW-42',
        date: '2026-02-20',
        dueDate: '2026-02-25',
        paymentMethod: 'cash',
        discount: 10,
        paidAmount: 120,
        discountNote: 'Member offer',
      },
    };

    const result = await service.renew(1, input);

    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(prisma.subscription.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          planId: 4n,
          startDate: new Date('2026-02-20T00:00:00.000Z'),
          endDate: new Date('2026-03-21T00:00:00.000Z'),
          status: SubscriptionStatus.UPCOMING,
        }),
      })
    );
    expect(prisma.invoice.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          number: 'RENEW-42',
          date: new Date('2026-02-20T00:00:00.000Z'),
          dueDate: new Date('2026-02-25T00:00:00.000Z'),
          discountAmount: 100,
          paidAmount: 120,
          totalAmount: 950,
          dueAmount: 830,
          status: 'ISSUED',
        }),
      })
    );
    expect(prisma.subscription.update).not.toHaveBeenCalled();
    expect(result.subscription.status).toBe(SubscriptionStatus.UPCOMING);
    expect(result.invoice.number).toBe('RENEW-42');
  });

  it('starts on the configured local today as ongoing and marks the expired source renewed', async () => {
    const { service, prisma } = createService({
      record: {
        status: SubscriptionStatus.EXPIRED,
        endDate: new Date('2026-02-11T00:00:00.000Z'),
      },
    });

    const result = await service.renew(1, {
      planId: 4,
      startDate: '2026-02-12',
      endDate: '2026-02-12',
    });

    expect(result.subscription.status).toBe(SubscriptionStatus.ONGOING);
    expect(prisma.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: SubscriptionStatus.RENEWED } })
    );
  });

  it('rejects subscriptions outside the configured renewal window and future-starting records', async () => {
    const tooLate = createService({
      record: {
        status: SubscriptionStatus.ONGOING,
        endDate: new Date('2026-02-20T00:00:00.000Z'),
      },
    });
    await expect(
      tooLate.service.renew(1, { planId: 4, startDate: '2026-02-21' })
    ).rejects.toBeInstanceOf(ConflictException);

    const notStarted = createService({
      record: {
        startDate: new Date('2026-02-13T00:00:00.000Z'),
      },
    });
    await expect(
      notStarted.service.renew(1, { planId: 4, startDate: '2026-02-20' })
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tooLate.prisma.subscription.create).not.toHaveBeenCalled();
    expect(notStarted.prisma.subscription.create).not.toHaveBeenCalled();
  });

  it('rejects cancelled records, duplicate renewals, and members with a future subscription', async () => {
    const cancelled = createService({ record: { status: SubscriptionStatus.CANCELLED } });
    await expect(
      cancelled.service.renew(1, { planId: 4, startDate: '2026-02-20' })
    ).rejects.toBeInstanceOf(ConflictException);

    const duplicate = createService();
    duplicate.prisma.subscription.findFirst.mockImplementation(({ where }: { where: QueryWhere }) =>
      Promise.resolve(
        where.id !== undefined
          ? subscription()
          : where.renewedFromSubscriptionId !== undefined
            ? { id: 8n }
            : null
      )
    );
    await expect(
      duplicate.service.renew(1, { planId: 4, startDate: '2026-02-20' })
    ).rejects.toBeInstanceOf(ConflictException);

    const futureMemberSubscription = createService();
    futureMemberSubscription.prisma.subscription.findFirst.mockImplementation(
      ({ where }: { where: QueryWhere }) =>
        Promise.resolve(
          where.id !== undefined ? subscription() : where.memberId !== undefined ? { id: 9n } : null
        )
    );
    await expect(
      futureMemberSubscription.service.renew(1, { planId: 4, startDate: '2026-02-20' })
    ).rejects.toBeInstanceOf(ConflictException);
    expect(futureMemberSubscription.prisma.subscription.create).not.toHaveBeenCalled();
  });

  it('rejects a renewal that overlaps the previous term or has an end date before its start', async () => {
    const { service, prisma } = createService();
    await expect(
      service.renew(1, { planId: 4, startDate: '2026-02-19', endDate: '2026-03-01' })
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.renew(1, { planId: 4, startDate: '2026-02-20', endDate: '2026-02-19' })
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.subscription.create).not.toHaveBeenCalled();
  });

  it('forces online invoices unpaid and updates expired subscriptions with renewals as renewed', async () => {
    const { service, prisma } = createService({
      record: {
        status: SubscriptionStatus.EXPIRED,
        endDate: new Date('2026-02-10T00:00:00.000Z'),
      },
    });
    prisma.subscription.findFirst.mockImplementation(({ where }: { where: QueryWhere }) =>
      Promise.resolve(
        where.id !== undefined
          ? subscription({
              status: SubscriptionStatus.EXPIRED,
              endDate: new Date('2026-02-10T00:00:00.000Z'),
            })
          : null
      )
    );
    const onlineResult = await service.renew(1, {
      planId: 4,
      startDate: '2026-02-20',
      invoice: { paymentMethod: 'online', paidAmount: 999 },
    });
    expect(onlineResult.invoice).toMatchObject({
      number: 'INV-202602-0001',
      date: new Date('2026-02-20T00:00:00.000Z'),
      dueDate: new Date('2026-02-20T00:00:00.000Z'),
      paidAmount: 0,
    });
    expect(prisma.invoice.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ paidAmount: 0 }) })
    );
    expect(prisma.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: SubscriptionStatus.RENEWED } })
    );

    const statusRows = [
      subscription({ id: 11n, endDate: new Date('2026-02-11T00:00:00.000Z'), renewals: [] }),
      subscription({
        id: 12n,
        endDate: new Date('2026-02-11T00:00:00.000Z'),
        renewals: [{ id: 13n }],
      }),
      subscription({
        id: 14n,
        endDate: new Date('2026-02-12T00:00:00.000Z'),
        status: SubscriptionStatus.ONGOING,
        renewals: [],
      }),
      subscription({
        id: 15n,
        endDate: new Date('2026-02-19T00:00:00.000Z'),
        status: SubscriptionStatus.ONGOING,
        renewals: [],
      }),
      subscription({ id: 16n, endDate: new Date('2026-02-20T00:00:00.000Z'), renewals: [] }),
      subscription({
        id: 17n,
        startDate: new Date('2026-02-13T00:00:00.000Z'),
        endDate: new Date('2026-03-01T00:00:00.000Z'),
        status: SubscriptionStatus.CANCELLED,
        renewals: [],
      }),
    ];
    const statusService = createService({ records: statusRows });
    const statusResult = await statusService.service.markSubscriptionsStatus();

    expect(statusResult).toEqual({ updated: 6, errors: 0 });
    expect(
      statusService.prisma.subscription.update.mock.calls.map(([call]) => ({
        id: call.where.id,
        status: call.data.status,
      }))
    ).toEqual([
      { id: 11n, status: SubscriptionStatus.EXPIRED },
      { id: 12n, status: SubscriptionStatus.RENEWED },
      { id: 14n, status: SubscriptionStatus.EXPIRING },
      { id: 15n, status: SubscriptionStatus.EXPIRING },
      { id: 16n, status: SubscriptionStatus.ONGOING },
      { id: 17n, status: SubscriptionStatus.UPCOMING },
    ]);
  });
});
