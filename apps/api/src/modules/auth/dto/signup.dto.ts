import {
  IsEmail,
  IsString,
  Length,
  Matches,
  IsOptional,
  IsIn,
} from 'class-validator';

export class SignupDto {
  @IsString()
  @Length(2, 120)
  fullName!: string;

  @IsEmail()
  email!: string;

  @Matches(/^\+216\d{8}$/, { message: 'Phone must be Tunisian format +216XXXXXXXX' })
  phone!: string;

  @IsString()
  @Length(8, 200)
  password!: string;

  @IsOptional()
  @IsIn(['en', 'fr', 'ar'])
  locale?: 'en' | 'fr' | 'ar';
}
