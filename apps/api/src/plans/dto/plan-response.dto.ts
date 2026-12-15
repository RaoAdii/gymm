import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ServiceResponseDto } from '../../services/dto/service-response.dto';

export class PlanResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 1 })
  serviceId!: number;

  @ApiProperty({ example: 'Monthly Gym' })
  name!: string;

  @ApiPropertyOptional({ example: 'GYM-MONTHLY' })
  code!: string | null;

  @ApiPropertyOptional({ example: 'Monthly gym access' })
  description!: string | null;

  @ApiProperty({ example: 30 })
  days!: number;

  @ApiProperty({ example: 50.0 })
  amount!: number;

  @ApiProperty({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE', 'ARCHIVED'] })
  status!: string;

  @ApiProperty({ example: 1 })
  sortOrder!: number;

  @ApiProperty({ type: () => ServiceResponseDto, required: false })
  service?: ServiceResponseDto;

  @ApiProperty({ example: 5 })
  subscriptionsCount!: number;

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z' })
  updatedAt!: Date;

  @ApiPropertyOptional({ example: '2024-01-15T10:30:00.000Z' })
  deletedAt!: Date | null;
}
