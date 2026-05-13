import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';

const ASSET_TYPES = [
  'cash',
  'gold_grams',
  'silver_grams',
  'inventory',
  'receivables',
  'deductible',
] as const;

export class UpsertZakatAssetDto {
  @IsIn(ASSET_TYPES)
  type!: (typeof ASSET_TYPES)[number];

  @IsOptional()
  @IsInt()
  @Min(0)
  valueMillimes?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  units?: number | null;

  @IsOptional()
  @IsString()
  @Length(0, 500)
  note?: string | null;
}

export class MarkZakatPaidDto {
  @IsInt()
  @Min(0)
  amountMillimes!: number;

  @IsOptional()
  @IsDateString()
  paidAt?: string;

  @IsOptional()
  @IsString()
  @Length(0, 500)
  recipientNote?: string | null;
}
