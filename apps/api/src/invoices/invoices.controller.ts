import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Action } from '../casl/casl-ability.factory';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { InvoicesService } from './invoices.service';

@ApiTags('invoices')
@ApiBearerAuth()
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'Invoice' })
  @ApiOperation({ summary: 'List invoices' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({ name: 'include', required: false })
  @ApiQuery({ name: 'filter[status]', required: false })
  @ApiQuery({ name: 'filter[subscription_id]', required: false })
  @ApiQuery({ name: 'filter[payment_method]', required: false })
  @ApiQuery({ name: 'filter[date]', required: false, description: 'Date or from..to' })
  @ApiQuery({ name: 'filter[due_date]', required: false, description: 'Date or from..to' })
  @ApiQuery({ name: 'filter[created_at]', required: false, description: 'Date or from..to' })
  async findAll(@Query() query: Record<string, unknown>) {
    return this.invoicesService.findAll(query);
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'Invoice' })
  @ApiOperation({ summary: 'Get an invoice by ID' })
  @ApiParam({ name: 'id', type: Number })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query('trashed') trashed?: 'with' | 'only' | 'without'
  ) {
    return { data: await this.invoicesService.findOne(id, trashed) };
  }

  @Post()
  @CheckAbilities({ action: Action.Create, subject: 'Invoice' })
  @ApiOperation({ summary: 'Create an invoice' })
  async create(
    @Body() body: Record<string, unknown>,
    @CurrentUser('id') userId: number | undefined
  ) {
    return { data: await this.invoicesService.create(body, userId) };
  }

  @Put(':id')
  @CheckAbilities({ action: Action.Update, subject: 'Invoice' })
  @ApiOperation({ summary: 'Update an invoice' })
  @ApiParam({ name: 'id', type: Number })
  async update(@Param('id', ParseIntPipe) id: number, @Body() body: Record<string, unknown>) {
    return { data: await this.invoicesService.update(id, body) };
  }

  @Delete(':id')
  @CheckAbilities({ action: Action.Delete, subject: 'Invoice' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete an invoice' })
  async softDelete(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.invoicesService.softDelete(id);
  }

  @Post(':id/restore')
  @CheckAbilities({ action: Action.Restore, subject: 'Invoice' })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Restore a soft-deleted invoice' })
  async restore(@Param('id', ParseIntPipe) id: number) {
    return { data: await this.invoicesService.restore(id) };
  }

  @Delete(':id/force')
  @CheckAbilities({ action: Action.ForceDelete, subject: 'Invoice' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Permanently delete a soft-deleted invoice' })
  async forceDelete(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.invoicesService.forceDelete(id);
  }

  @Get(':id/pdf')
  @CheckAbilities({ action: Action.Read, subject: 'Invoice' })
  @ApiOperation({ summary: 'Render invoice PDF inline' })
  @ApiParam({ name: 'id', type: Number })
  async getPdf(@Param('id', ParseIntPipe) id: number, @Res() response: Response) {
    const pdf = await this.invoicesService.renderPdf(id);
    response
      .status(HttpStatus.OK)
      .type('application/pdf')
      .setHeader('Content-Disposition', `inline; filename="${pdf.filename}"`)
      .send(pdf.bytes);
  }

  @Get(':id/pdf/download')
  @CheckAbilities({ action: Action.Read, subject: 'Invoice' })
  @ApiOperation({ summary: 'Download invoice PDF' })
  @ApiParam({ name: 'id', type: Number })
  async downloadPdf(@Param('id', ParseIntPipe) id: number, @Res() response: Response) {
    const pdf = await this.invoicesService.renderPdf(id);
    response
      .status(HttpStatus.OK)
      .type('application/pdf')
      .setHeader('Content-Disposition', `attachment; filename="${pdf.filename}"`)
      .send(pdf.bytes);
  }

  @Get(':id/transactions')
  @CheckAbilities({ action: Action.Read, subject: 'Invoice' })
  @ApiOperation({ summary: 'List invoice payment and refund transactions' })
  @ApiParam({ name: 'id', type: Number })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  async listTransactions(
    @Param('id', ParseIntPipe) id: number,
    @Query('page') page?: string,
    @Query('per_page') perPage?: string
  ) {
    return this.invoicesService.listTransactions(id, page, perPage);
  }

  @Post(':id/transactions')
  @CheckAbilities({ action: Action.Update, subject: 'Invoice' })
  @ApiOperation({ summary: 'Record a payment or refund transaction' })
  @ApiParam({ name: 'id', type: Number })
  @HttpCode(HttpStatus.CREATED)
  async recordTransaction(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @CurrentUser('id') userId: number | undefined,
    @Res({ passthrough: true }) response: Response
  ) {
    const result = await this.invoicesService.recordTransaction(id, body, idempotencyKey, userId);
    if (result.replayed) response.status(HttpStatus.OK);
    return { data: result.data };
  }

  @Delete(':id/transactions/:transactionId')
  @CheckAbilities({ action: Action.Update, subject: 'Invoice' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an invoice transaction and reconcile its balance' })
  @ApiParam({ name: 'id', type: Number })
  @ApiParam({ name: 'transactionId', type: Number })
  async deleteTransaction(
    @Param('id', ParseIntPipe) id: number,
    @Param('transactionId', ParseIntPipe) transactionId: number
  ): Promise<void> {
    await this.invoicesService.deleteTransaction(id, transactionId);
  }
}
