import { IsEmail, IsString, MinLength } from 'class-validator';
import { NormalizeEmail } from './normalize-email';

export class RegisterUserDto {
	@NormalizeEmail()
	@IsEmail()
	email: string;

	@IsString()
	@MinLength(6)
	password: string;
}
