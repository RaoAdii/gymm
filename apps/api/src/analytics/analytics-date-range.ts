import { BadRequestException } from '@nestjs/common';

export type AnalyticsPeriod =
  'today' | '7days' | '30days' | 'month' | 'quarter' | 'ytd' | 'year' | 'custom';

export interface AnalyticsDateRange {
  start: Date;
  end: Date;
  startDate: string;
  endDate: string;
  utcStart: Date;
  utcEnd: Date;
  timezone: string;
}

function dateParts(date: Date, timezone: string): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  return {
    year: Number(parts.find(part => part.type === 'year')?.value),
    month: Number(parts.find(part => part.type === 'month')?.value),
    day: Number(parts.find(part => part.type === 'day')?.value),
  };
}

function dateString({ year, month, day }: { year: number; month: number; day: number }): string {
  return `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
}

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return dateString({
    year: result.getUTCFullYear(),
    month: result.getUTCMonth() + 1,
    day: result.getUTCDate(),
  });
}

function utcAtLocalMidnight(date: string, timezone: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const target = Date.UTC(year, month - 1, day);
  let guess = target;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(guess));
    const read = (key: string) => Number(parts.find(part => part.type === key)?.value);
    const represented = Date.UTC(
      read('year'),
      read('month') - 1,
      read('day'),
      read('hour'),
      read('minute'),
      read('second')
    );
    const difference = target - represented;
    if (difference === 0) break;
    guess += difference;
  }
  return new Date(guess);
}

function parseDate(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new BadRequestException('startDate and endDate must use YYYY-MM-DD format');
  }
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    throw new BadRequestException('startDate and endDate must be valid calendar dates');
  }
  return value;
}

export function createAnalyticsDateRange(
  filters: { period?: unknown; startDate?: unknown; endDate?: unknown },
  timezone = 'UTC',
  now = new Date()
): AnalyticsDateRange {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone });
  } catch {
    throw new BadRequestException(`Invalid time zone: ${timezone}`);
  }
  const today = dateParts(now, timezone);
  const todayString = dateString(today);
  const period = typeof filters.period === 'string' ? filters.period : '7days';
  let startDate: string;
  let endDate = todayString;
  switch (period) {
    case 'today':
      startDate = todayString;
      break;
    case '30days':
      startDate = addDays(todayString, -29);
      break;
    case 'month':
      startDate = `${today.year}-${today.month.toString().padStart(2, '0')}-01`;
      break;
    case 'quarter': {
      const firstMonth = Math.floor((today.month - 1) / 3) * 3 + 1;
      startDate = `${today.year}-${firstMonth.toString().padStart(2, '0')}-01`;
      break;
    }
    case 'ytd':
    case 'year':
      startDate = `${today.year}-01-01`;
      break;
    case 'custom': {
      startDate = parseDate(
        filters.startDate,
        `${today.year}-${today.month.toString().padStart(2, '0')}-01`
      );
      endDate = parseDate(filters.endDate, todayString);
      if (startDate > endDate) [startDate, endDate] = [endDate, startDate];
      break;
    }
    case '7days':
    default:
      startDate = addDays(todayString, -6);
      break;
  }
  const utcStart = utcAtLocalMidnight(startDate, timezone);
  const utcEnd = utcAtLocalMidnight(addDays(endDate, 1), timezone);
  return {
    start: new Date(`${startDate}T00:00:00.000Z`),
    end: new Date(`${endDate}T23:59:59.999Z`),
    startDate,
    endDate,
    utcStart,
    utcEnd,
    timezone,
  };
}
