import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class RenewSubscriptionInvoiceDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  number?: string | null;

  @ApiPropertyOptional({ example: '2026-09-28' })
  @IsOptional()
  @IsDateString()
  date?: string | null;

  @ApiPropertyOptional({ example: '2026-09-28' })
  @IsOptional()
  @IsDateString()
  dueDate?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  paymentMethod?: string | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  discount?: number | null;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  discountAmount?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  discountNote?: string | null;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  paidAmount?: number | null;
}

export class RenewSubscriptionDto {
  @ApiProperty({ example: 1, description: 'Plan to apply to the renewed subscription' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  planId!: number;

  @ApiProperty({ example: '2026-09-28' })
  @IsDateString()
  startDate!: string;

  @ApiPropertyOptional({ example: '2026-10-27' })
  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  @ApiPropertyOptional({ type: RenewSubscriptionInvoiceDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => RenewSubscriptionInvoiceDto)
  invoice?: RenewSubscriptionInvoiceDto;

  @ApiPropertyOptional({ example: true, description: 'Whether to auto-renew the new subscription' })
  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;
}
