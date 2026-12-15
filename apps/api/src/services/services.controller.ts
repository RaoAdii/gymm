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
import { ServicesService } from './services.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { Action } from '../casl/casl-ability.factory';

@ApiTags('services')
@ApiBearerAuth()
@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'Service' })
  @ApiOperation({ summary: 'List all services' })
  @ApiQuery({ name: 'q', required: false, description: 'Global search' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false, description: 'field:dir,field2:dir' })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({ name: 'include', required: false, description: 'Comma-separated relations' })
  @ApiQuery({ name: 'filter[name]', required: false })
  @ApiQuery({ name: 'filter[isActive]', required: false })
  @ApiQuery({ name: 'filter[status]', required: false })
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
    return this.servicesService.findAll({ q, page, perPage, sort, trashed, include, filter });
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'Service' })
  @ApiOperation({ summary: 'Get a service by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query('trashed') trashed?: 'with' | 'only' | 'without'
  ) {
    return this.servicesService.findOne(id, trashed);
  }

  @Post()
  @CheckAbilities({ action: Action.Create, subject: 'Service' })
  @ApiOperation({ summary: 'Create a new service' })
  async create(@Body() dto: CreateServiceDto, @CurrentUser('id') userId: number) {
    return this.servicesService.create(dto, userId);
  }

  @Put(':id')
  @CheckAbilities({ action: Action.Update, subject: 'Service' })
  @ApiOperation({ summary: 'Update a service' })
  @ApiParam({ name: 'id', type: Number })
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateServiceDto) {
    return this.servicesService.update(id, dto);
  }

  @Delete(':id')
  @CheckAbilities({ action: Action.Delete, subject: 'Service' })
  @ApiOperation({ summary: 'Soft delete a service' })
  @ApiParam({ name: 'id', type: Number })
  async softDelete(@Param('id', ParseIntPipe) id: number) {
    return this.servicesService.softDelete(id);
  }

  @Post(':id/restore')
  @CheckAbilities({ action: Action.Restore, subject: 'Service' })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore a soft-deleted service' })
  @ApiParam({ name: 'id', type: Number })
  async restore(@Param('id', ParseIntPipe) id: number) {
    return this.servicesService.restore(id);
  }

  @Delete(':id/force')
  @CheckAbilities({ action: Action.ForceDelete, subject: 'Service' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Force delete a service (permanent)' })
  @ApiParam({ name: 'id', type: Number })
  async forceDelete(@Param('id', ParseIntPipe) id: number) {
    await this.servicesService.forceDelete(id);
  }
}
