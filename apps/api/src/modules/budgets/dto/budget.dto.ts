import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  Matches,
  Min,
} from 'class-validator';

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

export class UpsertBudgetDto {
  @IsIn(CATEGORIES)
  category!: (typeof CATEGORIES)[number];

  @Matches(/^\d{4}-\d{2}$/, { message: 'month must be YYYY-MM' })
  month!: string;

  @IsInt()
  @Min(0)
  limitMillimes!: number;

  @IsOptional()
  @IsBoolean()
  rolloverEnabled?: boolean;
}

export class BudgetQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}$/)
  month?: string;
}
