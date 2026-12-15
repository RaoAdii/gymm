import { describe, expect, it, vi } from 'vitest';
import { EnquiriesService } from './enquiries.service';

describe('EnquiriesService', () => {
  it('creates an enquiry with a pending follow-up and returns follow-up-scheduled status', async () => {
    const enquiry = {
      id: 1n,
      userId: 7n,
      firstName: 'Taylor',
      lastName: 'Prospect',
      email: 'taylor@example.com',
      phone: '+91 9000000000',
      date: new Date('2026-12-15'),
      gender: 'MALE',
      dob: null,
      address: null,
      country: null,
      city: null,
      state: null,
      pincode: null,
      interestedIn: [],
      source: null,
      goal: null,
      startBy: null,
      status: 'FOLLOW_UP_SCHEDULED',
      lostReason: null,
      convertedAt: null,
      createdAt: new Date('2026-12-15T10:00:00Z'),
      updatedAt: new Date('2026-12-15T10:00:00Z'),
      deletedAt: null,
      member: null,
      followUps: [
        {
          status: 'PENDING',
          scheduleDate: new Date('2026-12-16'),
          deletedAt: null,
        },
      ],
    };
    const tx = {
      enquiry: {
        create: vi.fn().mockResolvedValue(enquiry),
        update: vi.fn().mockResolvedValue(enquiry),
        findUnique: vi.fn().mockResolvedValue(enquiry),
      },
      followUp: { create: vi.fn().mockResolvedValue({ id: 1n }) },
    };
    const prisma = {
      enquiry: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn(),
        count: vi.fn(),
        update: vi.fn(),
        create: vi.fn(),
        delete: vi.fn(),
      },
      followUp: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), updateMany: vi.fn() },
      $transaction: vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) =>
        callback(tx)
      ),
    };

    const service = new EnquiriesService(prisma as never);
    const result = await service.create(
      {
        name: 'Taylor Prospect',
        email: 'taylor@example.com',
        contact: '+91 9000000000',
        follow_up: { method: 'call', schedule_date: '2026-12-16' },
      },
      7
    );

    expect(tx.followUp.create).toHaveBeenCalled();
    expect(result.status).toBe('follow_up_scheduled');
    expect(result.next_follow_up_at).toBe('2026-12-16');
  });

  it('requires a lost reason and does not mutate the enquiry', async () => {
    const prisma = {
      enquiry: {
        findFirst: vi.fn().mockResolvedValue({
          id: 1n,
          status: 'LEAD',
          member: null,
        }),
      },
    };
    const service = new EnquiriesService(prisma as never);

    await expect(service.update(1, { status: 'lost' })).rejects.toMatchObject({
      response: expect.objectContaining({ message: 'lost_reason is required' }),
    });
  });
});
