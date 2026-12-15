import { describe, expect, it, vi } from 'vitest';
import { FollowUpsService } from './follow-ups.service';

describe('FollowUpsService', () => {
  it('marks a done follow-up as completed and does not reopen terminal enquiries', async () => {
    const followUp = {
      id: 1n,
      enquiryId: 2n,
      userId: 7n,
      scheduleDate: new Date('2026-12-16'),
      method: 'CALL',
      outcome: 'Interested',
      status: 'DONE',
      completedAt: new Date('2026-12-15'),
      createdAt: new Date('2026-12-15T10:00:00Z'),
      updatedAt: new Date('2026-12-15T10:00:00Z'),
      deletedAt: null,
    };
    const prisma = {
      followUp: {
        findFirst: vi.fn().mockResolvedValue(followUp),
        findUnique: vi.fn(),
        update: vi.fn().mockResolvedValue(followUp),
      },
      enquiry: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce({ id: 2n, status: 'MEMBER' })
          .mockResolvedValueOnce({ id: 2n, status: 'MEMBER' }),
        update: vi.fn(),
      },
    };
    prisma.followUp.findUnique.mockResolvedValue(followUp);
    const service = new FollowUpsService(prisma as never);

    const result = await service.update(1, { status: 'done' });

    expect(result.status).toBe('done');
    expect(prisma.enquiry.update).not.toHaveBeenCalled();
  });

  it('blocks force deletion until the follow-up is soft deleted', async () => {
    const prisma = {
      followUp: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1n,
          deletedAt: null,
        }),
      },
    };
    const service = new FollowUpsService(prisma as never);
    await expect(service.forceDelete(1)).rejects.toMatchObject({ status: 403 });
  });
});
