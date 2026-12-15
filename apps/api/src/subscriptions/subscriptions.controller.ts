import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { SubscriptionsService } from './subscriptions.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { RenewSubscriptionDto } from './dto/renew-subscription.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { Action } from '../casl/casl-ability.factory';

@ApiTags('subscriptions')
@ApiBearerAuth()
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'Subscription' })
  @ApiOperation({ summary: 'List all subscriptions' })
  @ApiQuery({ name: 'q', required: false, description: 'Global search' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false, description: 'field:dir,field2:dir' })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({
    name: 'include',
    required: false,
    description: 'Comma-separated relations (member,plan,invoices)',
  })
  @ApiQuery({ name: 'filter[memberId]', required: false })
  @ApiQuery({ name: 'filter[planId]', required: false })
  @ApiQuery({ name: 'filter[status]', required: false })
  @ApiQuery({ name: 'filter[autoRenew]', required: false })
  @ApiQuery({ name: 'filter[startDate][from]', required: false })
  @ApiQuery({ name: 'filter[startDate][to]', required: false })
  @ApiQuery({ name: 'filter[endDate][from]', required: false })
  @ApiQuery({ name: 'filter[endDate][to]', required: false })
  @ApiQuery({ name: 'filter[createdAt][from]', required: false })
  @ApiQuery({ name: 'filter[createdAt][to]', required: false })
  async findAll(
    @Query('q') q?: string,
    @Query('page') page?: number,
    @Query('per_page') perPage?: number,
    @Query('sort') sort?: string,
    @Query('trashed') trashed?: 'with' | 'only' | 'without',
    @Query('include') include?: string,
    @Query('filter') filter?: Record<string, unknown>
  ) {
    return this.subscriptionsService.findAll({ q, page, perPage, sort, trashed, include, filter });
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'Subscription' })
  @ApiOperation({ summary: 'Get a subscription by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query('trashed') trashed?: 'with' | 'only' | 'without'
  ) {
    return this.subscriptionsService.findOne(id, trashed);
  }

  @Post()
  @CheckAbilities({ action: Action.Create, subject: 'Subscription' })
  @ApiOperation({ summary: 'Create a new subscription' })
  async create(@Body() dto: CreateSubscriptionDto, @CurrentUser('id') userId: number) {
    return this.subscriptionsService.create(dto, userId);
  }

  @Put(':id')
  @CheckAbilities({ action: Action.Update, subject: 'Subscription' })
  @ApiOperation({ summary: 'Update a subscription' })
  @ApiParam({ name: 'id', type: Number })
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSubscriptionDto) {
    return this.subscriptionsService.update(id, dto);
  }

  @Delete(':id')
  @CheckAbilities({ action: Action.Delete, subject: 'Subscription' })
  @ApiOperation({ summary: 'Soft delete a subscription' })
  @ApiParam({ name: 'id', type: Number })
  async softDelete(@Param('id', ParseIntPipe) id: number) {
    return this.subscriptionsService.softDelete(id);
  }

  @Post(':id/restore')
  @CheckAbilities({ action: Action.Restore, subject: 'Subscription' })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore a soft-deleted subscription' })
  @ApiParam({ name: 'id', type: Number })
  async restore(@Param('id', ParseIntPipe) id: number) {
    return this.subscriptionsService.restore(id);
  }

  @Delete(':id/force')
  @CheckAbilities({ action: Action.ForceDelete, subject: 'Subscription' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Force delete a subscription (permanent) - blocked if invoices exist' })
  @ApiParam({ name: 'id', type: Number })
  async forceDelete(@Param('id', ParseIntPipe) id: number) {
    await this.subscriptionsService.forceDelete(id);
  }

  @Post(':id/renew')
  @CheckAbilities({ action: Action.Update, subject: 'Subscription' })
  @ApiOperation({ summary: 'Renew a subscription' })
  @ApiParam({ name: 'id', type: Number })
  async renew(@Param('id', ParseIntPipe) id: number, @Body() dto: RenewSubscriptionDto) {
    return this.subscriptionsService.renew(id, dto);
  }
}
