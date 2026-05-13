import { IsOptional, IsUUID } from 'class-validator';

export class ApplyReceiptDto {
  @IsOptional()
  @IsUUID()
  accountId?: string;
}
