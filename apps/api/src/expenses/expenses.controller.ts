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
import { Action } from '../casl/casl-ability.factory';
import { CheckAbilities } from '../casl/decorators/check-abilities.decorator';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { ExpenseIndexParams, ExpensesService } from './expenses.service';

@ApiTags('expenses')
@ApiBearerAuth()
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Get()
  @CheckAbilities({ action: Action.Read, subject: 'Expense' })
  @ApiOperation({ summary: 'List expenses' })
  @ApiQuery({ name: 'q', required: false, description: 'Search name, category, vendor and notes' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'per_page', required: false, type: Number })
  @ApiQuery({ name: 'sort', required: false, description: 'Allowlisted fields, comma-separated' })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  @ApiQuery({
    name: 'include',
    required: false,
    description: 'Expenses have no includable relations',
  })
  @ApiQuery({ name: 'filter[status]', required: false })
  @ApiQuery({ name: 'filter[category]', required: false })
  @ApiQuery({ name: 'filter[date]', required: false, description: 'Date or from..to' })
  @ApiQuery({ name: 'filter[created_at]', required: false, description: 'Date or from..to' })
  async findAll(@Query() query: ExpenseIndexParams) {
    return this.expensesService.findAll(query);
  }

  @Get(':id')
  @CheckAbilities({ action: Action.Read, subject: 'Expense' })
  @ApiOperation({ summary: 'Get an expense' })
  @ApiParam({ name: 'id', type: Number })
  @ApiQuery({ name: 'trashed', required: false, enum: ['with', 'only', 'without'] })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query('trashed') trashed?: 'with' | 'only' | 'without'
  ) {
    return this.expensesService.findOne(id, trashed);
  }

  @Post()
  @CheckAbilities({ action: Action.Create, subject: 'Expense' })
  @ApiOperation({ summary: 'Create an expense' })
  async create(@Body() dto: CreateExpenseDto) {
    return this.expensesService.create(dto);
  }

  @Put(':id')
  @CheckAbilities({ action: Action.Update, subject: 'Expense' })
  @ApiOperation({ summary: 'Update an expense' })
  @ApiParam({ name: 'id', type: Number })
  async update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateExpenseDto) {
    return this.expensesService.update(id, dto);
  }

  @Delete(':id')
  @CheckAbilities({ action: Action.Delete, subject: 'Expense' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Soft-delete an expense' })
  @ApiParam({ name: 'id', type: Number })
  async softDelete(@Param('id', ParseIntPipe) id: number): Promise<void> {
    await this.expensesService.softDelete(id);
  }
}
