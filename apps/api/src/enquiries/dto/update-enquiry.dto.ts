import { PartialType } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { CreateEnquiryDto } from './create-enquiry.dto';

export class UpdateEnquiryDto extends PartialType(CreateEnquiryDto) {
  @IsOptional()
  @IsString()
  @IsIn(['lead', 'lost', 'LEAD', 'LOST'])
  status?: 'lead' | 'lost' | 'LEAD' | 'LOST';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  lost_reason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  lostReason?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  user_id?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  userId?: number;
}
