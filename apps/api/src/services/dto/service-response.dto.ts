import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PlanResponseDto } from '../../plans/dto/plan-response.dto';

export class ServiceResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Gym Access' })
  name!: string;

  @ApiPropertyOptional({ example: 'Access to gym facilities and equipment' })
  description!: string | null;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ example: 1 })
  sortOrder!: number;

  @ApiProperty({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE', 'ARCHIVED'] })
  status!: string;

  @ApiProperty({ type: () => [PlanResponseDto], required: false })
  plans?: PlanResponseDto[];

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z' })
  updatedAt!: Date;

  @ApiPropertyOptional({ example: '2024-01-15T10:30:00.000Z' })
  deletedAt!: Date | null;
}
