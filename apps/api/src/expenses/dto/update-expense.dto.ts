import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  EXPENSE_PAYMENT_METHODS,
  EXPENSE_STATUS_INPUTS,
  ExpensePaymentMethodInput,
  ExpenseStatusInput,
} from './create-expense.dto';

export class UpdateExpenseDto {
  @ApiPropertyOptional({ example: 'Monthly rent' })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ example: 1200, nullable: true })
  @ValidateIf((_dto, value) => value !== undefined)
  @Transform(({ value }) =>
    value === null || value === undefined || value === '' ? value : Number(value)
  )
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  amount?: number | null;

  @ApiPropertyOptional({ example: '2026-03-01' })
  @ValidateIf((_dto, value) => value !== undefined)
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({ example: '2026-03-05', nullable: true })
  @IsOptional()
  @IsDateString()
  dueDate?: string | null;

  @ApiPropertyOptional({ example: 'paid', enum: EXPENSE_STATUS_INPUTS, nullable: true })
  @IsOptional()
  @IsIn(EXPENSE_STATUS_INPUTS)
  status?: ExpenseStatusInput | null;

  @ApiPropertyOptional({ example: 'rent', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string | null;

  @ApiPropertyOptional({ example: 'Property Owner', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  vendor?: string | null;

  @ApiPropertyOptional({ example: '2026-03-01T10:00:00Z', nullable: true })
  @IsOptional()
  @IsDateString()
  paidAt?: string | null;

  @ApiPropertyOptional({ example: 'bank_transfer', enum: EXPENSE_PAYMENT_METHODS, nullable: true })
  @IsOptional()
  @IsIn(EXPENSE_PAYMENT_METHODS)
  paymentMethod?: ExpensePaymentMethodInput | null;

  @ApiPropertyOptional({ example: 'BANK-123', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  paymentReference?: string | null;

  @ApiPropertyOptional({ example: 'Urgent repair', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;
}
