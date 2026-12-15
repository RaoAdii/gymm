import { IsArray, ValidateNested, IsString, IsOptional, IsBoolean } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { CreateMemberDto } from './create-member.dto';

export class MemberImportDto {
  @ApiProperty({ type: [CreateMemberDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateMemberDto)
  members!: CreateMemberDto[];

  @ApiPropertyOptional({ example: true, description: 'Skip rows with validation errors' })
  @IsOptional()
  @IsBoolean()
  skipErrors?: boolean;
}

export class MemberExportDto {
  @ApiPropertyOptional({ example: ['ACTIVE', 'INACTIVE'], description: 'Filter by status' })
  @IsOptional()
  @IsString({ each: true })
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
