import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';

const config = {
	get: (key: string) => (key === 'JWT_SECRET' ? 'test-secret' : undefined),
} as unknown as ConfigService;

describe('JwtStrategy.validate', () => {
	const strategy = new JwtStrategy(config);
	const claims = { sub: 'u1', email: 'a@example.test', role: 'USER' };

	it('maps an access token to the request user', () => {
		expect(strategy.validate({ ...claims, type: 'access' })).toEqual({
			userId: 'u1',
			email: 'a@example.test',
			role: 'USER',
		});
	});

	it('rejects a refresh token', () => {
		expect(() =>
			strategy.validate({ sub: 'u1', jti: 'j1', type: 'refresh' })
		).toThrow(UnauthorizedException);
		expect(() => strategy.validate({ ...claims, type: 'refresh' })).toThrow(
			UnauthorizedException
		);
	});

	it('rejects a token without a type', () => {
		expect(() => strategy.validate(claims)).toThrow(UnauthorizedException);
	});

	it('refuses to start without a secret', () => {
		const empty = { get: () => undefined } as unknown as ConfigService;
		expect(() => new JwtStrategy(empty)).toThrow('JWT_SECRET is not defined');
	});
});
