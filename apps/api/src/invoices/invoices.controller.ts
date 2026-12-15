import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { InvoicesService } from './invoices.service';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { Action } from '../casl/casl-ability.factory';

@ApiTags('invoices')
@ApiBearerAuth()
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'Invoice' })
  @ApiOperation({ summary: 'List all invoices' })
  async findAll() {
    return { data: [], meta: { total: 0, page: 1, perPage: 15, lastPage: 1 } };
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'Invoice' })
  @ApiOperation({ summary: 'Get an invoice by ID' })
  @ApiParam({ name: 'id', type: Number })
  async findOne(@Param('id', ParseIntPipe) _id: number) {
    return { message: 'Not implemented yet' };
  }

  @Get(':id/pdf')
  @CheckAbilities({ action: Action.Read, subject: 'Invoice' })
  @ApiOperation({ summary: 'Get invoice PDF' })
  @ApiParam({ name: 'id', type: Number })
  async getPdf(@Param('id', ParseIntPipe) _id: number) {
    return { message: 'Not implemented yet' };
  }

  @Get(':id/pdf/download')
  @CheckAbilities({ action: Action.Read, subject: 'Invoice' })
  @ApiOperation({ summary: 'Download invoice PDF' })
  @ApiParam({ name: 'id', type: Number })
  async downloadPdf(@Param('id', ParseIntPipe) _id: number) {
    return { message: 'Not implemented yet' };
  }
}
