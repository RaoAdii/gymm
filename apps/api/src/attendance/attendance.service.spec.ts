import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service';
import { AttendanceService } from './attendance.service';

describe('AttendanceService', () => {
  let service: AttendanceService;
  const prisma = {
    member: { findFirst: vi.fn() },
    subscription: { findFirst: vi.fn() },
    attendance: {
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
    },
  };

  beforeEach(() => {
    vi.resetAllMocks();
    service = new AttendanceService(prisma as unknown as PrismaService);
  });

  it('filters and paginates attendance while excluding soft-deleted rows by default', async () => {
    prisma.attendance.findMany.mockResolvedValue([]);
    prisma.attendance.count.mockResolvedValue(0);

    const result = await service.findAll({
      q: 'Taylor',
      page: '2',
      per_page: '25',
      sort: '-checked_in_at',
      filter: { memberId: '4', visitedOn: '2026-10-01..2026-10-31' },
    });

    const query = prisma.attendance.findMany.mock.calls[0][0];
    expect(query.where).toMatchObject({
      deletedAt: null,
      memberId: 4n,
      member: {
        OR: [
          { firstName: { contains: 'Taylor' } },
          { lastName: { contains: 'Taylor' } },
          { code: { contains: 'Taylor' } },
          { email: { contains: 'Taylor' } },
        ],
      },
    });
    expect(query.where.visitedOn.gte.toISOString()).toBe('2026-10-01T00:00:00.000Z');
    expect(query.where.visitedOn.lte.toISOString()).toBe('2026-10-31T23:59:59.999Z');
    expect(query.orderBy).toEqual([{ checkedInAt: 'desc' }]);
    expect(query.skip).toBe(25);
    expect(query.take).toBe(25);
    expect(result.meta).toEqual({ total: 0, page: 2, perPage: 25, lastPage: 0 });
  });

  it('rejects unknown includes and filters instead of passing arbitrary Prisma query fields', async () => {
    await expect(service.findAll({ include: 'password' })).rejects.toBeInstanceOf(
      BadRequestException
    );
    await expect(service.findAll({ filter: { secret: true } })).rejects.toBeInstanceOf(
      BadRequestException
    );
    expect(prisma.attendance.findMany).not.toHaveBeenCalled();
  });

  it('does not expose soft-deleted attendance unless explicitly requested', async () => {
    prisma.attendance.findFirst.mockResolvedValue(null);

    await expect(service.findOne(10)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.attendance.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 10n, deletedAt: null } })
    );
  });

  it('requires an active member with an in-date current subscription to check in', async () => {
    prisma.member.findFirst.mockResolvedValue({ id: 4n, status: 'ACTIVE' });
    prisma.subscription.findFirst.mockResolvedValue({
      id: 9n,
      startDate: new Date('2026-09-01T00:00:00Z'),
      endDate: new Date('2026-09-30T00:00:00Z'),
      status: 'ONGOING',
    });
    prisma.attendance.findFirst.mockResolvedValue(null);
    prisma.attendance.create.mockResolvedValue({
      id: 10n,
      memberId: 4n,
      subscriptionId: 9n,
      checkedInById: 7n,
      visitedOn: new Date('2026-09-28T00:00:00Z'),
      checkedInAt: new Date('2026-09-28T08:00:00Z'),
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      member: {
        id: 4n,
        code: 'M-4',
        firstName: 'Taylor',
        lastName: 'Member',
        email: 'taylor@example.test',
        phone: null,
      },
      subscription: {
        id: 9n,
        startDate: new Date('2026-09-01T00:00:00Z'),
        endDate: new Date('2026-09-30T00:00:00Z'),
        status: 'ONGOING',
      },
      checkedInBy: { id: 7n, name: 'Manager', email: 'manager@example.test' },
    });

    const result = await service.checkIn({ memberId: 4, checkedInAt: '2026-09-28T08:00:00Z' }, 7);
    expect(prisma.subscription.findFirst.mock.calls[0][0].where.status.in).toEqual([
      'ONGOING',
      'EXPIRING',
    ]);
    expect(prisma.attendance.create.mock.calls[0][0].data.subscriptionId).toBe(9n);
    expect(result.id).toBe(10);
  });
});
