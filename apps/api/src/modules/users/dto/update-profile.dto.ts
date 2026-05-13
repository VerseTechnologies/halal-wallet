import {
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  ArrayMaxSize,
  ValidateIf,
} from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @Length(2, 120)
  fullName?: string;

  @IsOptional()
  @IsIn(['en', 'fr', 'ar'])
  locale?: 'en' | 'fr' | 'ar';

  @IsOptional()
  @IsIn(['strict', 'balanced', 'track_only'])
  classificationStrictness?: 'strict' | 'balanced' | 'track_only';

  @IsOptional()
  @IsIn(['lt_1000', '1000_2000', '2000_4000', 'gt_4000', 'unspecified'])
  monthlyIncomeRange?: 'lt_1000' | '1000_2000' | '2000_4000' | 'gt_4000' | 'unspecified';

  @IsOptional()
  @IsIn(['salaried', 'freelance', 'both', 'unspecified'])
  employmentType?: 'salaried' | 'freelance' | 'both' | 'unspecified';

  @IsOptional()
  @IsIn(['18_24', '25_32', '33_40', '40_plus', 'unspecified'])
  ageRange?: '18_24' | '25_32' | '33_40' | '40_plus' | 'unspecified';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  goals?: string[];

  @IsOptional()
  @IsBoolean()
  roundUpEnabled?: boolean;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null)
  @IsUUID()
  defaultRoundUpGoalId?: string | null;

  @IsOptional()
  @IsBoolean()
  onboardingComplete?: boolean;
}
