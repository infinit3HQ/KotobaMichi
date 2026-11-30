import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

function contextFor(user: unknown): ExecutionContext {
	return {
		getHandler: () => () => undefined,
		getClass: () => class {},
		switchToHttp: () => ({ getRequest: () => ({ user }) }),
	} as unknown as ExecutionContext;
}

function guardRequiring(roles: string[] | undefined) {
	const reflector = new Reflector();
	jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(roles);
	return new RolesGuard(reflector);
}

describe('RolesGuard', () => {
	it('allows any request when no roles are required', () => {
		expect(guardRequiring(undefined).canActivate(contextFor(undefined))).toBe(
			true
		);
	});

	it('allows a user whose role matches exactly', () => {
		expect(
			guardRequiring(['ADMIN']).canActivate(contextFor({ role: 'ADMIN' }))
		).toBe(true);
	});

	it('rejects a role that only contains the required one as a substring', () => {
		expect(
			guardRequiring(['ADMIN']).canActivate(contextFor({ role: 'NOT_ADMIN' }))
		).toBe(false);
		expect(
			guardRequiring(['ADMIN']).canActivate(
				contextFor({ role: 'ADMINISTRATOR' })
			)
		).toBe(false);
	});

	it('rejects a role that is a substring of the required one', () => {
		expect(
			guardRequiring(['ADMIN']).canActivate(contextFor({ role: 'ADM' }))
		).toBe(false);
	});

	it('rejects requests without a user or with a non-string role', () => {
		const guard = guardRequiring(['ADMIN']);
		expect(guard.canActivate(contextFor(undefined))).toBe(false);
		expect(guard.canActivate(contextFor({ role: ['ADMIN'] }))).toBe(false);
	});
});
