import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';

export class RenewSubscriptionDto {
  @ApiPropertyOptional({ example: true, description: 'Whether to auto-renew the new subscription' })
  @IsOptional()
  autoRenew?: boolean;
}
