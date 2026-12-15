import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const COMMUNICATION_EVENTS = [
  'invoice_issued',
  'payment_reminder',
  'payment_receipt',
  'member_welcome',
  'membership_expiring',
  'membership_renewed',
  'membership_expired',
  'invoice_overdue',
  'member_inactive',
  'enquiry_follow_up',
] as const;
export type CommunicationEventInput = (typeof COMMUNICATION_EVENTS)[number];

export class CreateCommunicationTemplateDto {
  @ApiProperty({ example: 'Birthday greeting' })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ enum: COMMUNICATION_EVENTS })
  @IsIn(COMMUNICATION_EVENTS)
  event!: CommunicationEventInput;

  @ApiPropertyOptional({ example: 'EMAIL', enum: ['EMAIL'] })
  @IsOptional()
  @IsIn(['EMAIL'])
  channel?: 'EMAIL';

  @ApiProperty({ example: 'Welcome {{ member_name }}' })
  @IsString()
  @MaxLength(150)
  subject!: string;

  @ApiProperty({ example: 'Hello {{ member_name }}.' })
  @IsString()
  body!: string;
}

export class UpdateCommunicationTemplateDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ enum: COMMUNICATION_EVENTS })
  @IsOptional()
  @IsIn(COMMUNICATION_EVENTS)
  event?: CommunicationEventInput;

  @ApiPropertyOptional({ enum: ['EMAIL'] })
  @IsOptional()
  @IsIn(['EMAIL'])
  channel?: 'EMAIL';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  subject?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  body?: string;
}

export class SetAutomationDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  enabled!: boolean;
}
