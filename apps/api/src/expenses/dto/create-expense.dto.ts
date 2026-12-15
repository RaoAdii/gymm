import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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

export const EXPENSE_STATUSES = ['pending', 'paid', 'overdue'] as const;
export const EXPENSE_STATUS_INPUTS = [
  ...EXPENSE_STATUSES,
  ...EXPENSE_STATUSES.map(status => status.toUpperCase()),
] as const;
export const EXPENSE_PAYMENT_METHODS = [
  'cash',
  'card',
  'upi',
  'bank_transfer',
  'cheque',
  'other',
] as const;

export type ExpenseStatusInput = (typeof EXPENSE_STATUS_INPUTS)[number];
export type ExpensePaymentMethodInput = (typeof EXPENSE_PAYMENT_METHODS)[number];

export class CreateExpenseDto {
  @ApiProperty({ example: 'Monthly rent' })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ example: 1200 })
  @Transform(({ value }) =>
    value === null || value === undefined || value === '' ? value : Number(value)
  )
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999999999.99)
  amount!: number | null;

  @ApiProperty({ example: '2026-03-01' })
  @IsDateString()
  date!: string;

  @ApiPropertyOptional({ example: '2026-03-05', nullable: true })
  @IsOptional()
  @IsDateString()
  dueDate?: string | null;

  @ApiPropertyOptional({ example: 'paid', enum: EXPENSE_STATUS_INPUTS })
  @IsOptional()
  @IsIn(EXPENSE_STATUS_INPUTS)
  status?: ExpenseStatusInput;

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

  @ApiPropertyOptional({ example: '2026-03-01T10:00:00Z' })
  @ValidateIf(dto => dto.status?.toLowerCase() === 'paid')
  @IsDateString()
  paidAt?: string;

  @ApiPropertyOptional({ example: 'bank_transfer', enum: EXPENSE_PAYMENT_METHODS })
  @ValidateIf(dto => dto.status?.toLowerCase() === 'paid')
  @IsIn(EXPENSE_PAYMENT_METHODS)
  paymentMethod?: ExpensePaymentMethodInput;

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
