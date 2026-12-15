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
import { PlansService } from './plans.service';
import { CreatePlanDto } from './dto/create-plan.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { Action } from '../casl/casl-ability.factory';

@ApiTags('plans')
@ApiBearerAuth()
@Controller('plans')
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'Plan' })
  @ApiOperation({ summary: 'List all plans' })
  @ApiQuery({ name: 'q', required: false, description: 'Global search' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false, description: 'field:dir,field2:dir' })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({
    name: 'include',
    required: false,
    description: 'Comma-separated relations (service)',
  })
  @ApiQuery({ name: 'filter[name]', required: false })
  @ApiQuery({ name: 'filter[code]', required: false })
  @ApiQuery({ name: 'filter[serviceId]', required: false })
  @ApiQuery({ name: 'filter[status]', required: false })
  @ApiQuery({ name: 'filter[amount][from]', required: false })
  @ApiQuery({ name: 'filter[amount][to]', required: false })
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
    return this.plansService.findAll({ q, page, perPage, sort, trashed, include, filter });
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'Plan' })
  @ApiOperation({ summary: 'Get a plan by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query('trashed') trashed?: 'with' | 'only' | 'without'
  ) {
    return this.plansService.findOne(id, trashed);
  }

  @Post()
  @CheckAbilities({ action: Action.Create, subject: 'Plan' })
  @ApiOperation({ summary: 'Create a new plan' })
  async create(@Body() dto: CreatePlanDto, @CurrentUser('id') userId: number) {
    return this.plansService.create(dto, userId);
  }

  @Put(':id')
  @CheckAbilities({ action: Action.Update, subject: 'Plan' })
  @ApiOperation({ summary: 'Update a plan' })
  @ApiParam({ name: 'id', type: Number })
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdatePlanDto) {
    return this.plansService.update(id, dto);
  }

  @Delete(':id')
  @CheckAbilities({ action: Action.Delete, subject: 'Plan' })
  @ApiOperation({ summary: 'Soft delete a plan' })
  @ApiParam({ name: 'id', type: Number })
  async softDelete(@Param('id', ParseIntPipe) id: number) {
    return this.plansService.softDelete(id);
  }

  @Post(':id/restore')
  @CheckAbilities({ action: Action.Restore, subject: 'Plan' })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore a soft-deleted plan' })
  @ApiParam({ name: 'id', type: Number })
  async restore(@Param('id', ParseIntPipe) id: number) {
    return this.plansService.restore(id);
  }

  @Delete(':id/force')
  @CheckAbilities({ action: Action.ForceDelete, subject: 'Plan' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Force delete a plan (permanent) - blocked if subscriptions exist' })
  @ApiParam({ name: 'id', type: Number })
  async forceDelete(@Param('id', ParseIntPipe) id: number) {
    await this.plansService.forceDelete(id);
  }
}
