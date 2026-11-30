import { IsEmail, IsString } from 'class-validator';
import { NormalizeEmail } from './normalize-email';

export class LoginUserDto {
	@NormalizeEmail()
	@IsEmail()
	email: string;

	@IsString()
	password: string;
}
