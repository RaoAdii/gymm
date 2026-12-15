import {
  IsEmail,
  IsString,
  IsOptional,
  IsIn,
  MaxLength,
  IsDateString,
  IsEnum,
  IsBoolean,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Gender } from '@prisma/client';

export class CreateMemberDto {
  @ApiProperty({ example: 'John', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  firstName!: string;

  @ApiProperty({ example: 'Doe', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  lastName!: string;

  @ApiPropertyOptional({ example: 'john.doe@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: '+15551234567' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  phone?: string;

  @ApiPropertyOptional({ example: '+15551234568' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  emergencyContact?: string;

  @ApiPropertyOptional({ example: 'No known issues' })
  @IsOptional()
  @IsString()
  healthIssue?: string;

  @ApiProperty({ example: 'MALE', enum: ['MALE', 'FEMALE', 'OTHER'] })
  @IsEnum(['MALE', 'FEMALE', 'OTHER'])
  gender!: Gender;

  @ApiProperty({ example: '1990-05-15' })
  @IsDateString()
  dob!: string;

  @ApiPropertyOptional({ example: '123 Main St' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'New York' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  city?: string;

  @ApiPropertyOptional({ example: 'NY' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  state?: string;

  @ApiPropertyOptional({ example: 'USA' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  country?: string;

  @ApiPropertyOptional({ example: '10001' })
  @IsOptional()
  @IsString()
  pincode?: string;

  @ApiPropertyOptional({ example: 'website', description: 'Source of lead' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  source?: string;

  @ApiPropertyOptional({ example: 'weight_loss', description: 'Member goal' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  goal?: string;

  @ApiPropertyOptional({ example: true, description: 'Enable email communications' })
  @IsOptional()
  @IsBoolean()
  emailCommunicationEnabled?: boolean;

  @ApiPropertyOptional({ example: '2024-01-15', description: 'Join date (defaults to today)' })
  @IsOptional()
  @IsDateString()
  joinedAt?: string;

  @ApiPropertyOptional({ example: 1, description: 'Enquiry ID if converted from enquiry' })
  @IsOptional()
  @IsString()
  enquiryId?: string;

  @ApiPropertyOptional({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE', 'ARCHIVED'] })
  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE', 'ARCHIVED'])
  status?: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
}
