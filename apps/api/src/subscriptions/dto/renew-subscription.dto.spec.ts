import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { RenewSubscriptionDto } from './renew-subscription.dto';

describe('RenewSubscriptionDto', () => {
  it('requires a valid plan and start date while accepting an optional end date and invoice', async () => {
    const dto = plainToInstance(RenewSubscriptionDto, {
      planId: '4',
      startDate: '2026-09-28',
      endDate: '2026-10-27',
      invoice: {
        number: 'INV-RENEW-001',
        date: '2026-09-28',
        dueDate: '2026-10-01',
        paymentMethod: 'cash',
        discount: '10',
        paidAmount: '25',
      },
    });

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.planId).toBe(4);
    expect(dto.invoice?.discount).toBe(10);
    expect(dto.invoice?.paidAmount).toBe(25);
  });

  it('rejects invalid plan/date data and invalid nested invoice values', async () => {
    const dto = plainToInstance(RenewSubscriptionDto, {
      planId: 0,
      startDate: 'not-a-date',
      invoice: { discount: 101, paidAmount: -1 },
    });

    const errors = await validate(dto, { whitelist: true });
    expect(errors.map(error => error.property)).toEqual(
      expect.arrayContaining(['planId', 'startDate', 'invoice'])
    );
    expect(errors.find(error => error.property === 'invoice')?.children?.length).toBeGreaterThan(0);
  });
});
