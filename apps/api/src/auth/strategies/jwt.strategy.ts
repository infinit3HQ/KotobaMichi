import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../types';

export interface JwtPayload {
	sub?: string;
	email?: string;
	role?: string;
	type?: string;
	jti?: string;
}

const cookieExtractor = (req: Request | undefined): string | null => {
	const cookies = req?.cookies as Record<string, unknown> | undefined;
	const token = cookies?.['access_token'];
	return typeof token === 'string' && token ? token : null;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
	constructor(configService: ConfigService) {
		const secret = configService.get<string>('JWT_SECRET');
		if (!secret) {
			throw new Error('JWT_SECRET is not defined');
		}
		super({
			jwtFromRequest: ExtractJwt.fromExtractors([
				cookieExtractor,
				ExtractJwt.fromAuthHeaderAsBearerToken(),
			]),
			ignoreExpiration: false,
			secretOrKey: secret,
		});
	}

	/**
	 * Refresh tokens share the signing secret, so only tokens marked as access
	 * tokens may authenticate a request.
	 */
	validate(payload: JwtPayload): AuthenticatedRequest['user'] {
		if (
			payload?.type !== 'access' ||
			!payload.sub ||
			!payload.email ||
			!payload.role
		) {
			throw new UnauthorizedException('Invalid access token');
		}
		return { userId: payload.sub, email: payload.email, role: payload.role };
	}
}
