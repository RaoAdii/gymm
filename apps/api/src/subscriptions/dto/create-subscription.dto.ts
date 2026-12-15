import { IsInt, IsDateString, IsOptional, IsBoolean, IsEnum, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SubscriptionStatus } from '@prisma/client';

export class CreateSubscriptionDto {
  @ApiProperty({ example: 1, description: 'Member ID' })
  @IsInt()
  @Min(1)
  memberId!: number;

  @ApiProperty({ example: 1, description: 'Plan ID' })
  @IsInt()
  @Min(1)
  planId!: number;

  @ApiProperty({ example: '2024-01-15', description: 'Start date' })
  @IsDateString()
  startDate!: string;

  @ApiProperty({ example: '2024-02-14', description: 'End date' })
  @IsDateString()
  endDate!: string;

  @ApiPropertyOptional({ example: true, description: 'Auto-renew subscription' })
  @IsOptional()
  @IsBoolean()
  autoRenew?: boolean;

  @ApiPropertyOptional({
    example: 'UPCOMING',
    enum: SubscriptionStatus,
  })
  @IsOptional()
  @IsEnum(SubscriptionStatus)
  status?: SubscriptionStatus;
}
