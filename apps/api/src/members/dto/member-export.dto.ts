import { IsOptional, IsString, IsArray, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class MemberExportDto {
  @ApiPropertyOptional({ example: ['ACTIVE', 'INACTIVE'], description: 'Filter by status' })
  @IsOptional()
  @IsArray()
  @IsEnum(['ACTIVE', 'INACTIVE', 'ARCHIVED'], { each: true })
  status?: string[];

  @ApiPropertyOptional({ example: '2024-01-01', description: 'Export members joined after date' })
  @IsOptional()
  @IsString()
  joinedAfter?: string;

  @ApiPropertyOptional({ example: '2024-12-31', description: 'Export members joined before date' })
  @IsOptional()
  @IsString()
  joinedBefore?: string;
}
