import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MemberResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'MEM-0001' })
  code!: string;

  @ApiProperty({ example: 'John' })
  firstName!: string;

  @ApiProperty({ example: 'Doe' })
  lastName!: string;

  @ApiProperty({ example: 'John Doe' })
  fullName!: string;

  @ApiPropertyOptional({ example: 'john.doe@example.com' })
  email!: string | null;

  @ApiPropertyOptional({ example: '+15551234567' })
  phone!: string | null;

  @ApiPropertyOptional({ example: '+15551234568' })
  emergencyContact!: string | null;

  @ApiPropertyOptional({ example: 'No known issues' })
  healthIssue!: string | null;

  @ApiProperty({ example: 'MALE', enum: ['MALE', 'FEMALE', 'OTHER'] })
  gender!: string;

  @ApiProperty({ example: '1990-05-15T00:00:00.000Z' })
  dob!: Date;

  @ApiPropertyOptional({ example: '123 Main St' })
  address!: string | null;

  @ApiPropertyOptional({ example: 'New York' })
  city!: string | null;

  @ApiPropertyOptional({ example: 'NY' })
  state!: string | null;

  @ApiPropertyOptional({ example: 'USA' })
  country!: string | null;

  @ApiPropertyOptional({ example: '10001' })
  pincode!: string | null;

  @ApiPropertyOptional({ example: 'website' })
  source!: string | null;

  @ApiPropertyOptional({ example: 'weight_loss' })
  goal!: string | null;

  @ApiProperty({ example: true })
  emailCommunicationEnabled!: boolean;

  @ApiProperty({ example: 'ACTIVE', enum: ['ACTIVE', 'INACTIVE', 'ARCHIVED'] })
  status!: string;

  @ApiProperty({ example: '2024-01-15T00:00:00.000Z' })
  joinedAt!: Date;

  @ApiPropertyOptional({ example: 1, description: 'Enquiry ID if converted from enquiry' })
  enquiryId!: number | null;

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z' })
  updatedAt!: Date;

  @ApiPropertyOptional({ example: '2024-01-15T10:30:00.000Z' })
  deletedAt!: Date | null;
}
