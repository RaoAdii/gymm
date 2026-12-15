import {
  IsArray,
  IsDateString,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Gender } from '@prisma/client';

export class CreateEnquiryFollowUpDto {
  @IsString()
  @IsIn(['call', 'email', 'in_person', 'whatsapp', 'other'])
  method!: 'call' | 'email' | 'in_person' | 'whatsapp' | 'other';

  @IsDateString()
  schedule_date!: string;

  @IsOptional()
  @IsString()
  outcome?: string;

  @IsOptional()
  @IsIn(['PENDING', 'DONE', 'pending', 'done'])
  status?: 'PENDING' | 'DONE' | 'pending' | 'done';
}

export class CreateEnquiryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  lastName?: string;

  @IsEmail()
  @MaxLength(255)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  contact?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  phone?: string;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsIn(['MALE', 'FEMALE', 'OTHER', 'male', 'female', 'other'])
  gender?: Gender | 'male' | 'female' | 'other';

  @IsOptional()
  @IsDateString()
  dob?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  state?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  pincode?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  interested_in?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  interestedIn?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(255)
  source?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  goal?: string;

  @IsOptional()
  @IsDateString()
  start_by?: string;

  @IsOptional()
  @IsDateString()
  startBy?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateEnquiryFollowUpDto)
  follow_up?: CreateEnquiryFollowUpDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => CreateEnquiryFollowUpDto)
  followUp?: CreateEnquiryFollowUpDto;
}
