import { IsInt, IsDateString, IsOptional, IsBoolean, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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
    enum: ['UPCOMING', 'ONGOING', 'EXPIRING', 'EXPIRED', 'RENEWED', 'CANCELLED'],
  })
  @IsOptional()
  status?: string;
}
