import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MemberResponseDto } from '../../members/dto/member-response.dto';
import { PlanResponseDto } from '../../plans/dto/plan-response.dto';

export class SubscriptionResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 1 })
  memberId!: number;

  @ApiProperty({ example: 1 })
  planId!: number;

  @ApiProperty({ example: '2024-01-15T00:00:00.000Z' })
  startDate!: Date;

  @ApiProperty({ example: '2024-02-14T00:00:00.000Z' })
  endDate!: Date;

  @ApiProperty({
    example: 'ONGOING',
    enum: ['UPCOMING', 'ONGOING', 'EXPIRING', 'EXPIRED', 'RENEWED', 'CANCELLED'],
  })
  status!: string;

  @ApiProperty({ example: false })
  autoRenew!: boolean;

  @ApiProperty({ example: 50.0 })
  subscriptionFee!: number;

  @ApiPropertyOptional({ type: () => MemberResponseDto, required: false })
  member?: MemberResponseDto;

  @ApiPropertyOptional({ type: () => PlanResponseDto, required: false })
  plan?: PlanResponseDto;

  @ApiProperty({ type: () => [Object], required: false })
  invoices?: Record<string, unknown>[];

  @ApiPropertyOptional({ example: 1, description: 'Previous subscription ID if renewed' })
  renewedFromSubscriptionId!: number | null;

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z' })
  updatedAt!: Date;

  @ApiPropertyOptional({ example: '2024-01-15T10:30:00.000Z' })
  deletedAt!: Date | null;
}
