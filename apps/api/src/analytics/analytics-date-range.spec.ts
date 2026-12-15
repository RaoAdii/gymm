import { BadRequestException } from '@nestjs/common';
import { createAnalyticsDateRange } from './analytics-date-range';

describe('createAnalyticsDateRange', () => {
  const now = new Date('2026-03-08T16:00:00.000Z');

  it('supports periods and timezone-aware exclusive UTC bounds across daylight saving', () => {
    const range = createAnalyticsDateRange({ period: 'today' }, 'America/New_York', now);
    expect(range.startDate).toBe('2026-03-08');
    expect(range.endDate).toBe('2026-03-08');
    expect(range.utcStart.toISOString()).toBe('2026-03-08T05:00:00.000Z');
    expect(range.utcEnd.toISOString()).toBe('2026-03-09T04:00:00.000Z');
  });

  it('defaults to the last seven days and normalizes reversed custom dates', () => {
    const recent = createAnalyticsDateRange({}, 'UTC', new Date('2026-02-23T12:00:00.000Z'));
    expect([recent.startDate, recent.endDate]).toEqual(['2026-02-17', '2026-02-23']);

    const custom = createAnalyticsDateRange(
      { period: 'custom', startDate: '2026-02-20', endDate: '2026-02-10' },
      'UTC',
      now
    );
    expect([custom.startDate, custom.endDate]).toEqual(['2026-02-10', '2026-02-20']);
  });

  it('rejects invalid date filters and time zones', () => {
    expect(() => createAnalyticsDateRange({ period: 'custom', startDate: '2026-02-30' })).toThrow(
      BadRequestException
    );
    expect(() => createAnalyticsDateRange({}, 'Not/A_Timezone')).toThrow(BadRequestException);
  });
});
