import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { Action } from '../casl/casl-ability.factory';
import { CaslGuard } from '../casl/casl.guard';
import { SettingsService } from '../settings/settings.service';
import { AnalyticsDateRange, createAnalyticsDateRange } from './analytics-date-range';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@ApiBearerAuth()
@Controller('analytics')
@UseGuards(AuthGuard('jwt'), CaslGuard)
@CheckAbilities({ action: Action.Read, subject: 'Analytics' })
export class AnalyticsController {
  constructor(
    private readonly analyticsService: AnalyticsService,
    private readonly settingsService: SettingsService
  ) {}

  @Get('financial')
  @CheckAbilities(
    { action: Action.Read, subject: 'Analytics' },
    { action: Action.Read, subject: 'Invoice' },
    { action: Action.Read, subject: 'Expense' }
  )
  @ApiOperation({ summary: 'Get financial metrics for a date range' })
  async financial(@Query() query: DateRangeQuery) {
    const range = await this.range(query);
    return {
      data: {
        range: { start: range.startDate, end: range.endDate },
        metrics: await this.analyticsService.financialMetrics(range),
      },
    };
  }

  @Get('membership')
  @ApiOperation({ summary: 'Get membership metrics for a date range' })
  async membership(@Query() query: DateRangeQuery) {
    const range = await this.range(query);
    return {
      data: {
        range: { start: range.startDate, end: range.endDate },
        metrics: await this.analyticsService.membershipMetrics(range),
      },
    };
  }

  @Get('cashflow-trend')
  @CheckAbilities(
    { action: Action.Read, subject: 'Analytics' },
    { action: Action.Read, subject: 'Invoice' },
    { action: Action.Read, subject: 'Expense' }
  )
  @ApiOperation({ summary: 'Get collected and expense trends for a date range' })
  async cashflowTrend(@Query() query: DateRangeQuery) {
    return { data: await this.analyticsService.cashflowTrend(await this.range(query)) };
  }

  @Get('expense-categories')
  @CheckAbilities(
    { action: Action.Read, subject: 'Analytics' },
    { action: Action.Read, subject: 'Expense' }
  )
  @ApiOperation({ summary: 'Get paid expenses grouped by category' })
  async expenseCategories(@Query() query: DateRangeQuery) {
    return { data: await this.analyticsService.expenseCategories(await this.range(query), 10) };
  }

  @Get('top-plans')
  @CheckAbilities(
    { action: Action.Read, subject: 'Analytics' },
    { action: Action.Read, subject: 'Invoice' }
  )
  @ApiOperation({ summary: 'Get plans ranked by collected payments' })
  async topPlans(@Query() query: DateRangeQuery) {
    return { data: await this.analyticsService.topPlans(await this.range(query), 5) };
  }

  @Get('recent-transactions')
  @CheckAbilities(
    { action: Action.Read, subject: 'Analytics' },
    { action: Action.Read, subject: 'Invoice' }
  )
  @ApiOperation({ summary: 'List recent invoice payments and refunds' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async recentTransactions(@Query() query: DateRangeQuery & { limit?: string }) {
    const limit = query.limit === undefined ? 5 : Number(query.limit);
    if (!Number.isInteger(limit)) throw new BadRequestException('limit must be an integer');
    const boundedLimit = limit > 0 ? Math.min(limit, 50) : 5;
    const range =
      query.period !== undefined || query.startDate !== undefined || query.endDate !== undefined
        ? await this.range(query)
        : undefined;
    return { data: await this.analyticsService.recentTransactions(range, boundedLimit) };
  }

  private async range(query: DateRangeQuery): Promise<AnalyticsDateRange> {
    const settings = await this.settingsService.get();
    const general = settings.general as Record<string, unknown> | undefined;
    const timezone =
      typeof general?.timezone === 'string'
        ? general.timezone
        : (process.env.APP_TIMEZONE ?? 'UTC');
    return createAnalyticsDateRange(query, timezone);
  }
}

interface DateRangeQuery {
  period?: string;
  startDate?: string;
  endDate?: string;
}
