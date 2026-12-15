import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Action } from '../casl/casl-ability.factory';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { CreateEnquiryDto, CreateEnquiryFollowUpDto } from './dto/create-enquiry.dto';
import { UpdateEnquiryDto } from './dto/update-enquiry.dto';
import { EnquiriesService, EnquiryFilterParams } from './enquiries.service';

@ApiTags('enquiries')
@ApiBearerAuth()
@Controller('enquiries')
export class EnquiriesController {
  constructor(private readonly service: EnquiriesService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'Enquiry' })
  @ApiOperation({ summary: 'List enquiries' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({ name: 'include', required: false })
  async findAll(
    @Query('q') q?: string,
    @Query('page') page?: number,
    @Query('per_page') perPage?: number,
    @Query('sort') sort?: string,
    @Query('trashed') trashed?: 'with' | 'only' | 'without',
    @Query('include') include?: string,
    @Query('filter') filter?: EnquiryFilterParams
  ) {
    return this.service.findAll({ q, page, perPage, sort, trashed, include, filter });
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'Enquiry' })
  @ApiParam({ name: 'id', type: Number })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query('trashed') trashed?: 'with' | 'only' | 'without'
  ) {
    return this.service.findOne(id, trashed);
  }

  @Post()
  @CheckAbilities({ action: Action.Create, subject: 'Enquiry' })
  async create(@Body() dto: CreateEnquiryDto, @CurrentUser('id') userId: number) {
    return this.service.create(dto, userId);
  }

  @Put(':id')
  @CheckAbilities({ action: Action.Update, subject: 'Enquiry' })
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateEnquiryDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @CheckAbilities({ action: Action.Delete, subject: 'Enquiry' })
  async softDelete(@Param('id', ParseIntPipe) id: number) {
    return this.service.softDelete(id);
  }

  @Post(':id/restore')
  @CheckAbilities({ action: Action.Restore, subject: 'Enquiry' })
  @HttpCode(HttpStatus.OK)
  async restore(@Param('id', ParseIntPipe) id: number) {
    return this.service.restore(id);
  }

  @Delete(':id/force')
  @CheckAbilities({ action: Action.ForceDelete, subject: 'Enquiry' })
  @HttpCode(HttpStatus.NO_CONTENT)
  async forceDelete(@Param('id', ParseIntPipe) id: number) {
    await this.service.forceDelete(id);
  }

  @Get(':id/follow-ups')
  @CheckAbilities({ action: Action.Read, subject: 'Enquiry' })
  async nestedIndex(
    @Param('id', ParseIntPipe) id: number,
    @Query('page') page = 1,
    @Query('per_page') perPage = 25
  ) {
    return this.service.nestedFollowUps(id, Number(page), Number(perPage));
  }

  @Post(':id/follow-ups')
  @CheckAbilities({ action: Action.Update, subject: 'Enquiry' })
  async nestedCreate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CreateEnquiryFollowUpDto,
    @CurrentUser('id') userId: number
  ) {
    return this.service.nestedCreate(
      id,
      {
        schedule_date: dto.schedule_date,
        method: dto.method,
        outcome: dto.outcome,
        status: dto.status,
      },
      userId
    );
  }
}
