import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

const MIN_MILLIMES = -1_000_000_000_000;
const MAX_MILLIMES = 1_000_000_000_000;

export class CreateAccountDto {
  @IsString()
  @Length(1, 100)
  name!: string;

  @IsOptional()
  @IsIn(['manual', 'ocr', 'bank_link'])
  source?: 'manual' | 'ocr' | 'bank_link';

  @IsOptional()
  @IsString()
  @Length(1, 100)
  bankName?: string | null;

  @IsOptional()
  @IsInt()
  @Min(MIN_MILLIMES)
  @Max(MAX_MILLIMES)
  openingBalanceMillimes?: number;
}

export class UpdateAccountDto {
  @IsOptional()
  @IsString()
  @Length(1, 100)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(1, 100)
  bankName?: string | null;
}
