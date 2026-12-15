import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsInt, IsOptional, Min } from 'class-validator';

export class CreateStaffAttendanceDto {
  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(1)
  staffId!: number;

  @ApiPropertyOptional({ example: '2026-10-07T08:00:00+05:30' })
  @IsOptional()
  @IsDateString()
  checkedInAt?: string;
}
