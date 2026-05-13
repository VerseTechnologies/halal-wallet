import { IsString, Matches } from 'class-validator';

export class RequestOtpDto {
  @Matches(/^\+216\d{8}$/, { message: 'Phone must be Tunisian format +216XXXXXXXX' })
  phone!: string;
}

export class VerifyOtpDto {
  @Matches(/^\+216\d{8}$/)
  phone!: string;

  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;
}
