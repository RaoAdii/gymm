import { IsIn, IsInt, IsOptional, IsString, Min, IsDateString } from 'class-validator';
import { FollowUpMethod, FollowUpStatus } from '@prisma/client';

export class CreateFollowUpDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  enquiry_id?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  enquiryId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  user_id?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  userId?: number;

  @IsOptional()
  @IsDateString()
  schedule_date?: string;

  @IsOptional()
  @IsDateString()
  scheduleDate?: string;

  @IsIn([
    'CALL',
    'EMAIL',
    'IN_PERSON',
    'WHATSAPP',
    'OTHER',
    'call',
    'email',
    'in_person',
    'whatsapp',
    'other',
  ])
  method!: FollowUpMethod | 'call' | 'email' | 'in_person' | 'whatsapp' | 'other';

  @IsOptional()
  @IsString()
  outcome?: string;

  @IsOptional()
  @IsOptional()
  @IsIn(['PENDING', 'DONE', 'pending', 'done'])
  status?: FollowUpStatus | 'pending' | 'done';
}
