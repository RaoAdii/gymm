import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export const STAFF_LEAVE_TYPES = [
  'casual',
  'sick',
  'unpaid',
  'other',
  'annual',
  'maternity',
  'paternity',
] as const;
export type StaffLeaveTypeInput = (typeof STAFF_LEAVE_TYPES)[number];

export class CreateStaffLeaveDto {
  @ApiPropertyOptional({ example: 12 })
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined || value === null || value === '' ? value : Number(value)
  )
  @IsInt()
  @Min(1)
  staffId?: number;

  @ApiProperty({ enum: STAFF_LEAVE_TYPES })
  @IsIn(STAFF_LEAVE_TYPES)
  type!: StaffLeaveTypeInput;

  @ApiProperty({ example: '2026-11-02' })
  @IsDateString()
  startDate!: string;

  @ApiProperty({ example: '2026-11-03' })
  @IsDateString()
  endDate!: string;

  @ApiProperty({ example: 'Doctor advised rest.' })
  @IsString()
  @MaxLength(2000)
  reason!: string;
}

export class UpdateStaffLeaveDto {
  @ApiPropertyOptional({ example: 12 })
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined || value === null || value === '' ? value : Number(value)
  )
  @IsInt()
  @Min(1)
  staffId?: number;

  @ApiPropertyOptional({ enum: STAFF_LEAVE_TYPES })
  @IsOptional()
  @IsIn(STAFF_LEAVE_TYPES)
  type?: StaffLeaveTypeInput;

  @ApiPropertyOptional({ example: '2026-11-02' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-11-03' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ example: 'Doctor advised rest.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}

export class ReviewStaffLeaveDto {
  @ApiProperty({ enum: ['approved', 'rejected'] })
  @IsIn(['approved', 'rejected'])
  status!: 'approved' | 'rejected';

  @ApiPropertyOptional({ example: 'Coverage is unavailable.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewNote?: string | null;
}

export class CancelStaffLeaveDto {
  @ApiProperty({ example: 'The appointment was moved.' })
  @IsString()
  @MaxLength(2000)
  cancellationReason!: string;
}
