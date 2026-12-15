import { IsObject, IsOptional } from 'class-validator';

export class UpdateSettingsDto {
  [key: string]: unknown;

  @IsOptional()
  @IsObject()
  general?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  invoice?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  member?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  charges?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  expenses?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  subscriptions?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  payments?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  notifications?: Record<string, unknown>;
}
