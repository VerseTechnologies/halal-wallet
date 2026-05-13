import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Min,
} from 'class-validator';

const TEMPLATES = ['apartment', 'wedding', 'hajj_umrah', 'emergency', 'education', 'custom'] as const;

export class CreateGoalDto {
  @IsString()
  @Length(1, 120)
  name!: string;

  @IsOptional()
  @IsIn(TEMPLATES)
  template?: (typeof TEMPLATES)[number];

  @IsInt()
  @Min(0)
  targetMillimes!: number;

  @IsOptional()
  @IsDateString()
  targetDate?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  monthlyContributionMillimes?: number;

  @IsOptional()
  @IsBoolean()
  isDefaultRoundUp?: boolean;
}

export class UpdateGoalDto {
  @IsOptional()
  @IsString()
  @Length(1, 120)
  name?: string;

  @IsOptional()
  @IsIn(TEMPLATES)
  template?: (typeof TEMPLATES)[number];

  @IsOptional()
  @IsInt()
  @Min(0)
  targetMillimes?: number;

  @IsOptional()
  @IsDateString()
  targetDate?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  monthlyContributionMillimes?: number;

  @IsOptional()
  @IsBoolean()
  isDefaultRoundUp?: boolean;
}

export class AddContributionDto {
  @IsInt()
  @Min(1)
  amountMillimes!: number;

  @IsOptional()
  @IsIn(['manual', 'round_up', 'rollover'])
  source?: 'manual' | 'round_up' | 'rollover';

  @IsOptional()
  @IsUUID()
  transactionId?: string;
}
