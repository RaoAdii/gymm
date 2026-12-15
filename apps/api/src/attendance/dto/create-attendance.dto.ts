import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsInt, IsOptional, Min } from 'class-validator';

export class CreateAttendanceDto {
  @ApiProperty({ example: 42 })
  @IsInt()
  @Min(1)
  memberId!: number;

  @ApiPropertyOptional({ example: '2026-09-28T08:00:00+05:30' })
  @IsOptional()
  @IsDateString()
  checkedInAt?: string;
}
