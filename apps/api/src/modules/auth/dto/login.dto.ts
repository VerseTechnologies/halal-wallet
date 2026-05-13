import { IsString, Length } from 'class-validator';

export class LoginDto {
  /** Email or Tunisian phone number. Validated server-side in the service. */
  @IsString()
  @Length(3, 200)
  identifier!: string;

  @IsString()
  @Length(1, 200)
  password!: string;
}
