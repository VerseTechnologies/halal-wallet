import {
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

const MIN_MILLIMES = -1_000_000_000_000;
const MAX_MILLIMES = 1_000_000_000_000;

const CATEGORIES = [
  'groceries',
  'restaurants',
  'transport',
  'fuel',
  'utilities',
  'rent',
  'healthcare',
  'education',
  'family',
  'charity',
  'entertainment',
  'subscriptions',
  'shopping',
  'travel',
  'fees',
  'salary',
  'gift',
  'other',
] as const;

export type Category = (typeof CATEGORIES)[number];

export class CreateTransactionDto {
  @IsOptional()
  @IsUUID()
  accountId?: string | null;

  @IsDateString()
  date!: string;

  @IsString()
  @Length(1, 200)
  merchant!: string;

  @IsOptional()
  @IsString()
  @Length(0, 500)
  description?: string;

  @IsInt()
  @Min(MIN_MILLIMES)
  @Max(MAX_MILLIMES)
  amountMillimes!: number;

  @IsIn(['spend', 'income'])
  type!: 'spend' | 'income';

  @IsOptional()
  @IsIn(CATEGORIES)
  category?: Category;

  @IsOptional()
  @IsIn(['manual', 'ocr', 'bank_link', 'seed'])
  source?: 'manual' | 'ocr' | 'bank_link' | 'seed';

  @IsOptional()
  @IsUUID()
  receiptId?: string | null;

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  notes?: string | null;
}

export class UpdateTransactionDto {
  @IsOptional()
  @IsUUID()
  accountId?: string | null;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsString()
  @Length(1, 200)
  merchant?: string;

  @IsOptional()
  @IsString()
  @Length(0, 500)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(MIN_MILLIMES)
  @Max(MAX_MILLIMES)
  amountMillimes?: number;

  @IsOptional()
  @IsIn(['spend', 'income'])
  type?: 'spend' | 'income';

  @IsOptional()
  @IsIn(CATEGORIES)
  category?: Category;

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  notes?: string | null;
}

export class ClassifyOverrideDto {
  @IsIn(['halal', 'haram', 'doubtful'])
  status!: 'halal' | 'haram' | 'doubtful';

  @IsOptional()
  @IsString()
  @Length(1, 500)
  reason?: string;
}

export class TransactionFilterDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  /** Repeatable: ?category=fuel&category=groceries */
  @IsOptional()
  @IsArray()
  @IsIn(CATEGORIES, { each: true })
  category?: Category[];

  @IsOptional()
  @IsArray()
  @IsIn(['halal', 'haram', 'doubtful'], { each: true })
  halalStatus?: Array<'halal' | 'haram' | 'doubtful'>;

  @IsOptional()
  @IsIn(['spend', 'income'])
  type?: 'spend' | 'income';

  @IsOptional()
  @IsUUID()
  accountId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_MILLIMES)
  @Max(MAX_MILLIMES)
  minMillimes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_MILLIMES)
  @Max(MAX_MILLIMES)
  maxMillimes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @IsOptional()
  @IsString()
  cursor?: string;
}
