import { BadRequestException, ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service';
import { StaffService } from './staff.service';

describe('StaffService', () => {
  let service: StaffService;
  const prisma = {
    user: { findFirst: vi.fn() },
    staffAttendance: {
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    staffLeave: {
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    staffActivity: { findMany: vi.fn(), count: vi.fn(), findFirst: vi.fn() },
  };

  beforeEach(() => {
    vi.resetAllMocks();
    service = new StaffService(prisma as unknown as PrismaService);
  });

  it('checks in only active staff and derives the business date in the configured time zone', async () => {
    const priorTimeZone = process.env.APP_TIMEZONE;
    process.env.APP_TIMEZONE = 'Asia/Kolkata';
    prisma.user.findFirst.mockResolvedValue({ id: 3n, status: 'ACTIVE' });
    prisma.staffAttendance.findFirst.mockResolvedValue(null);
    prisma.staffAttendance.create.mockResolvedValue({
      id: 11n,
      staffId: 3n,
      checkedInById: 7n,
      visitedOn: new Date('2026-10-08T00:00:00.000Z'),
      checkedInAt: new Date('2026-10-07T20:00:00.000Z'),
      staff: { id: 3n, name: 'Taylor', email: 'taylor@example.com', status: 'ACTIVE' },
      checkedInBy: { id: 7n, name: 'Manager', email: 'manager@example.com' },
    });

    try {
      const attendance = await service.checkInStaff(
        { staffId: 3, checkedInAt: '2026-10-07T20:00:00.000Z' },
        { id: 7 }
      );
      expect(prisma.staffAttendance.create.mock.calls[0][0].data.visitedOn.toISOString()).toBe(
        '2026-10-08T00:00:00.000Z'
      );
      expect(attendance.id).toBe(11);
      expect(attendance.staffId).toBe(3);
    } finally {
      if (priorTimeZone === undefined) delete process.env.APP_TIMEZONE;
      else process.env.APP_TIMEZONE = priorTimeZone;
    }
  });

  it('rejects duplicate same-day staff attendance', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 3n, status: 'ACTIVE' });
    prisma.staffAttendance.findFirst.mockResolvedValue({ id: 9n, checkedInAt: new Date() });

    await expect(
      service.checkInStaff({ staffId: 3, checkedInAt: '2026-10-07T08:00:00Z' }, { id: 7 })
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.staffAttendance.create).not.toHaveBeenCalled();
  });

  it('scopes staff leave lists to the signed-in staff member and validates overlapping dates', async () => {
    prisma.staffLeave.findMany.mockResolvedValue([]);
    prisma.staffLeave.count.mockResolvedValue(0);

    await service.findStaffLeaves(
      { filter: { staffId: '99', status: 'pending' } },
      { id: 12, permissions: [] }
    );
    expect(prisma.staffLeave.findMany.mock.calls[0][0].where).toMatchObject({
      staffId: 12n,
      status: 'pending',
      deletedAt: null,
    });

    prisma.user.findFirst.mockResolvedValue({ id: 12n });
    prisma.staffLeave.findFirst.mockResolvedValue({ id: 4n });
    await expect(
      service.createStaffLeave(
        {
          staffId: 99,
          type: 'sick',
          startDate: '2026-11-02',
          endDate: '2026-11-03',
          reason: 'Rest',
        },
        { id: 12, permissions: [] }
      )
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.staffLeave.create).not.toHaveBeenCalled();
    expect(prisma.staffLeave.findFirst.mock.calls[0][0].where.staffId).toBe(12n);
  });

  it('rejects a reversed leave range before querying for overlaps', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: 12n });

    await expect(
      service.createStaffLeave(
        {
          type: 'casual',
          startDate: '2026-11-04',
          endDate: '2026-11-03',
          reason: 'Family commitment',
        },
        { id: 12, permissions: [] }
      )
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.staffLeave.findFirst).not.toHaveBeenCalled();
  });

  it('filters staff activity metadata to observer-approved fields', async () => {
    prisma.staffActivity.findFirst.mockResolvedValue({
      id: 5n,
      userId: 8n,
      subjectType: 'App\\Models\\User',
      subjectId: 9n,
      activityType: 'updated',
      description: 'updated',
      metadata: {
        old: { name: 'Before', password: 'secret' },
        attributes: { name: 'After', password: 'new-secret' },
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      user: { id: 8n, name: 'Auditor', email: 'auditor@example.test' },
    });

    const result = await service.findStaffActivity(5);
    expect(result.metadata).toEqual({
      old: { name: 'Before' },
      attributes: { name: 'After' },
    });
  });
});
