import { Controller, Delete, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Action } from '../casl/casl-ability.factory';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { CommunicationsIndexParams, CommunicationsService } from './communications.service';

@ApiTags('communication-deliveries')
@ApiBearerAuth()
@Controller('communications/deliveries')
export class CommunicationDeliveriesController {
  constructor(private readonly communicationsService: CommunicationsService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'CommunicationDelivery' })
  @ApiOperation({ summary: 'List communication delivery history' })
  @ApiQuery({ name: 'q', required: false, description: 'Search recipients and subjects' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({ name: 'filter[status]', required: false })
  @ApiQuery({ name: 'filter[templateId]', required: false })
  @ApiQuery({ name: 'filter[recipient]', required: false })
  @ApiQuery({ name: 'filter[isTest]', required: false })
  async findAll(@Query() query: CommunicationsIndexParams) {
    return this.communicationsService.findDeliveries(query);
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'CommunicationDelivery' })
  @ApiOperation({ summary: 'Get a communication delivery record' })
  @ApiParam({ name: 'id', type: Number })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.communicationsService.findDelivery(id);
  }

  @Delete(':id')
  @CheckAbilities({ action: Action.Delete, subject: 'CommunicationDelivery' })
  @ApiOperation({ summary: 'Hide a delivery from active history' })
  @ApiParam({ name: 'id', type: Number })
  async softDelete(@Param('id', ParseIntPipe) id: number) {
    return this.communicationsService.softDeleteDelivery(id);
  }
}
