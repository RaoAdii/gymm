import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Action } from '../casl/casl-ability.factory';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  CreateCommunicationTemplateDto,
  SetAutomationDto,
  UpdateCommunicationTemplateDto,
} from './dto/communication-template.dto';
import {
  CommunicationsIndexParams,
  CommunicationsService,
  CommunicationsUser,
} from './communications.service';

@ApiTags('communication-templates')
@ApiBearerAuth()
@Controller('communications/templates')
export class CommunicationTemplatesController {
  constructor(private readonly communicationsService: CommunicationsService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'CommunicationTemplate' })
  @ApiOperation({ summary: 'List communication templates' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({ name: 'filter[event]', required: false })
  @ApiQuery({ name: 'filter[channel]', required: false })
  async findAll(@Query() query: CommunicationsIndexParams) {
    return this.communicationsService.findTemplates(query);
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'CommunicationTemplate' })
  @ApiOperation({ summary: 'Get a communication template' })
  @ApiParam({ name: 'id', type: Number })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.communicationsService.findTemplate(id);
  }

  @Post()
  @CheckAbilities({ action: Action.Create, subject: 'CommunicationTemplate' })
  @ApiOperation({ summary: 'Create a custom communication template' })
  async create(@Body() dto: CreateCommunicationTemplateDto) {
    return this.communicationsService.createTemplate(dto);
  }

  @Put(':id')
  @CheckAbilities({ action: Action.Update, subject: 'CommunicationTemplate' })
  @ApiOperation({ summary: 'Update a communication template' })
  @ApiParam({ name: 'id', type: Number })
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCommunicationTemplateDto) {
    return this.communicationsService.updateTemplate(id, dto);
  }

  @Delete(':id')
  @CheckAbilities({ action: Action.Delete, subject: 'CommunicationTemplate' })
  @ApiOperation({ summary: 'Soft-delete a custom communication template' })
  @ApiParam({ name: 'id', type: Number })
  async softDelete(@Param('id', ParseIntPipe) id: number) {
    return this.communicationsService.softDeleteTemplate(id);
  }

  @Post(':id/preview')
  @CheckAbilities({ action: Action.Read, subject: 'CommunicationTemplate' })
  @ApiOperation({ summary: 'Preview a template with safe example values; does not send email' })
  @ApiParam({ name: 'id', type: Number })
  async preview(@Param('id', ParseIntPipe) id: number) {
    return this.communicationsService.previewTemplate(id);
  }

  @Post(':id/use')
  @CheckAbilities({ action: Action.Update, subject: 'CommunicationTemplate' })
  @ApiOperation({ summary: 'Select this template for its configured event' })
  @ApiParam({ name: 'id', type: Number })
  async useForEvent(@Param('id', ParseIntPipe) id: number) {
    return this.communicationsService.useTemplate(id);
  }

  @Put(':id/automation')
  @CheckAbilities({ action: Action.Update, subject: 'CommunicationTemplate' })
  @ApiOperation({ summary: 'Set automatic delivery for an eligible event' })
  @ApiParam({ name: 'id', type: Number })
  async setAutomation(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetAutomationDto,
    @CurrentUser() user: CommunicationsUser
  ) {
    return this.communicationsService.setAutomation(id, dto.enabled, user);
  }
}
