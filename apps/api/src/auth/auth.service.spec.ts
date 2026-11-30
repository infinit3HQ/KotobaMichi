import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import type { DbService } from '@/db/drizzle.service';
import type { EmailService } from '@/email/email.service';
import { emailVerificationTokens, refreshTokens, users } from '@/db/schema';
import { and, eq, type SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { AuthService, REFRESH_COOKIE_PATH } from './auth.service';

type Row = Record<string, unknown>;

type Internals = {
	getUserByEmail: (email: string) => Promise<unknown>;
	getUserByGoogleId: (googleId: string) => Promise<unknown>;
	getUserById: (id: string) => Promise<unknown>;
	getRefreshTokenByJti: (jti: string) => Promise<unknown>;
	getEmailVerificationTokenByHash: (hash: string) => Promise<unknown>;
	issueAndSendEmailVerification: (id: string, email: string) => Promise<void>;
	enforceVerificationRateLimit: (id: string) => Promise<void>;
	revokeAllUserRefreshTokens: (userId: string) => Promise<void>;
	revokeRefreshToken: (jti: string, userId: string) => Promise<void>;
};

/**
 * A chainable stand-in for the drizzle client. It records every insert and
 * update; `updateRows` decides what an update's `returning()` resolves to.
 */
function fakeDb(updateRows: (values: Row) => Row[] = values => [values]) {
	const inserted: Row[] = [];
	const updates: { table: unknown; values: Row; where?: SQL | undefined }[] =
		[];
	const db = {
		insert: () => ({
			values: (values: Row) => {
				inserted.push(values);
				return Object.assign(Promise.resolve([values]), {
					returning: () => Promise.resolve([values]),
				});
			},
		}),
		update: (table: unknown) => ({
			set: (values: Row) => {
				const entry: (typeof updates)[number] = { table, values };
				updates.push(entry);
				const rows = updateRows(values);
				return {
					where: (where?: SQL) => {
						entry.where = where;
						return Object.assign(Promise.resolve(rows), {
							returning: () => Promise.resolve(rows),
						});
					},
				};
			},
		}),
		transaction: <T>(fn: (tx: unknown) => Promise<T>) => fn(db),
	};
	return { db, inserted, updates };
}

function makeService(
	opts: {
		updateRows?: (values: Row) => Row[];
		jwt?: Partial<Record<'verifyAsync' | 'sign', jest.Mock>>;
	} = {}
) {
	const { db, inserted, updates } = fakeDb(opts.updateRows);
	const jwt = {
		verifyAsync: jest.fn(),
		sign: jest.fn(() => 'signed-token'),
		...opts.jwt,
	};
	const service = new AuthService(
		{ db } as unknown as DbService,
		jwt as unknown as JwtService,
		{ get: () => undefined } as unknown as ConfigService,
		{} as EmailService
	);
	const internals = service as unknown as Internals;
	return { service, internals, jwt, inserted, updates };
}

const dialect = new PgDialect();
const toSql = (where: SQL | undefined) =>
	where ? dialect.sqlToQuery(where) : undefined;

function fakeRes() {
	const cookie = jest.fn();
	const clearCookie = jest.fn();
	const res = { cookie, clearCookie } as unknown as Response;
	return { res, cookie, clearCookie };
}

function reqWithRefresh(token: string) {
	return { cookies: { refresh_token: token } } as unknown as Request;
}

function setup(existing: Row | null) {
	const { service, internals, inserted, updates } = makeService();
	jest.spyOn(internals, 'getUserByEmail').mockResolvedValue(existing);
	const send = jest
		.spyOn(internals, 'issueAndSendEmailVerification')
		.mockResolvedValue(undefined);
	const limit = jest
		.spyOn(internals, 'enforceVerificationRateLimit')
		.mockResolvedValue(undefined);
	return { service, inserted, updates, send, limit };
}

const dto = { email: 'new@example.test', password: 'secret-123' };

describe('AuthService.register', () => {
	it('creates the account and reports the email as sent', async () => {
		const { service, inserted } = setup(null);
		await expect(service.register(dto)).resolves.toMatchObject({
			emailSent: true,
		});
		expect(inserted).toHaveLength(1);
	});

	it('stores the email lowercased and trimmed', async () => {
		const { service, inserted } = setup(null);
		await service.register({ ...dto, email: '  New@Example.TEST ' });
		expect(inserted[0]).toMatchObject({ email: 'new@example.test' });
	});

	it('keeps the account and says so when the verification email fails', async () => {
		const { service, inserted, send } = setup(null);
		send.mockRejectedValue(new Error('getaddrinfo ENOTFOUND smtp.invalid'));
		await expect(service.register(dto)).resolves.toMatchObject({
			emailSent: false,
		});
		expect(inserted).toHaveLength(1);
	});

	it('sends a fresh link carrying the new password, without changing the account', async () => {
		const { service, inserted, updates, send, limit } = setup({
			id: 'u1',
			email: dto.email,
			password: 'old-hash',
			isEmailVerified: false,
		});
		await expect(service.register(dto)).resolves.toMatchObject({
			emailSent: true,
		});
		expect(limit).toHaveBeenCalledWith('u1');
		expect(send).toHaveBeenCalledTimes(1);
		const [userId, email, pending] = send.mock.calls[0] as unknown as [
			string,
			string,
			string,
		];
		expect(userId).toBe('u1');
		expect(email).toBe(dto.email);
		expect(typeof pending).toBe('string');
		expect(pending).not.toBe('old-hash');
		expect(inserted).toHaveLength(0);
		expect(updates).toHaveLength(0);
	});

	it('still rejects an email that is already verified', async () => {
		const { service, updates } = setup({
			id: 'u1',
			email: dto.email,
			password: 'hash',
			isEmailVerified: true,
		});
		await expect(service.register(dto)).rejects.toBeInstanceOf(
			ConflictException
		);
		expect(updates).toHaveLength(0);
	});
});

describe('AuthService.refreshFromCookies', () => {
	it('clears cookies without revoking anything when the token has expired', async () => {
		const expired = Object.assign(new Error('jwt expired'), {
			name: 'TokenExpiredError',
		});
		const { service, internals, jwt } = makeService();
		jwt.verifyAsync.mockRejectedValue(expired);
		const revokeAll = jest.spyOn(internals, 'revokeAllUserRefreshTokens');
		const { res, clearCookie } = fakeRes();
		await expect(
			service.refreshFromCookies(reqWithRefresh('old'), res)
		).rejects.toBeInstanceOf(UnauthorizedException);
		expect(revokeAll).not.toHaveBeenCalled();
		expect(clearCookie).toHaveBeenCalledWith(
			'refresh_token',
			expect.objectContaining({ path: REFRESH_COOKIE_PATH })
		);
	});

	it('does not revoke anything for a token with a bad signature', async () => {
		const { service, internals, jwt } = makeService();
		jwt.verifyAsync.mockRejectedValue(new Error('invalid signature'));
		const revokeAll = jest.spyOn(internals, 'revokeAllUserRefreshTokens');
		await expect(
			service.refreshFromCookies(reqWithRefresh('forged'), fakeRes().res)
		).rejects.toBeInstanceOf(UnauthorizedException);
		expect(revokeAll).not.toHaveBeenCalled();
	});

	it('rejects an access token presented as a refresh token', async () => {
		const { service, jwt } = makeService();
		jwt.verifyAsync.mockResolvedValue({ sub: 'u1', type: 'access' });
		await expect(
			service.refreshFromCookies(reqWithRefresh('access'), fakeRes().res)
		).rejects.toBeInstanceOf(UnauthorizedException);
	});

	it('revokes every session when a rotated token is reused', async () => {
		const { service, internals, jwt } = makeService();
		jwt.verifyAsync.mockResolvedValue({
			sub: 'u1',
			jti: 'j1',
			type: 'refresh',
		});
		jest.spyOn(internals, 'getUserById').mockResolvedValue({ id: 'u1' });
		jest.spyOn(internals, 'getRefreshTokenByJti').mockResolvedValue({
			jti: 'j1',
			userId: 'u1',
			tokenHash: '00',
			revokedAt: new Date(),
			expiresAt: new Date(Date.now() + 60_000),
		});
		const revokeAll = jest
			.spyOn(internals, 'revokeAllUserRefreshTokens')
			.mockResolvedValue(undefined);
		await expect(
			service.refreshFromCookies(reqWithRefresh('reused'), fakeRes().res)
		).rejects.toBeInstanceOf(UnauthorizedException);
		expect(revokeAll).toHaveBeenCalledWith('u1');
	});
});

describe('AuthService cookies', () => {
	it('scopes the refresh cookie to the auth routes and drops the old root one', () => {
		const { service } = makeService();
		const { res, cookie, clearCookie } = fakeRes();
		service.setAuthCookies(res, { access_token: 'a', refresh_token: 'r' });
		expect(cookie).toHaveBeenCalledWith(
			'access_token',
			'a',
			expect.objectContaining({ path: '/', httpOnly: true })
		);
		expect(cookie).toHaveBeenCalledWith(
			'refresh_token',
			'r',
			expect.objectContaining({ path: REFRESH_COOKIE_PATH, httpOnly: true })
		);
		expect(clearCookie).toHaveBeenCalledWith(
			'refresh_token',
			expect.objectContaining({ path: '/' })
		);
	});

	it('defaults SameSite to lax in production', () => {
		const env = { ...process.env };
		process.env['NODE_ENV'] = 'production';
		delete process.env['COOKIE_SAMESITE'];
		try {
			const { service } = makeService();
			const { res, cookie } = fakeRes();
			service.setAuthCookies(res, { access_token: 'a', refresh_token: 'r' });
			expect(cookie).toHaveBeenCalledWith(
				'access_token',
				'a',
				expect.objectContaining({ sameSite: 'lax', secure: true })
			);
		} finally {
			process.env = env;
		}
	});
});

describe('AuthService.validateFromCookies', () => {
	it('keeps the refresh cookie when the access token has expired', async () => {
		const { service } = makeService({
			jwt: {
				verifyAsync: jest.fn().mockRejectedValue(new Error('jwt expired')),
			},
		});
		const { res, clearCookie } = fakeRes();
		const req = { cookies: { access_token: 'old' } } as unknown as Request;
		await expect(service.validateFromCookies(req, res)).rejects.toBeInstanceOf(
			UnauthorizedException
		);
		expect(clearCookie).toHaveBeenCalledWith('access_token', expect.anything());
		expect(clearCookie).not.toHaveBeenCalledWith(
			'refresh_token',
			expect.anything()
		);
	});

	it('clears nothing when there is no access token', async () => {
		const { service } = makeService();
		const { res, clearCookie } = fakeRes();
		const req = { cookies: {} } as unknown as Request;
		await expect(service.validateFromCookies(req, res)).rejects.toBeInstanceOf(
			UnauthorizedException
		);
		expect(clearCookie).not.toHaveBeenCalled();
	});
});

describe('AuthService.logoutFromCookies', () => {
	it('verifies the signature and revokes only that session', async () => {
		const { service, internals, jwt } = makeService();
		jwt.verifyAsync.mockResolvedValue({
			sub: 'u1',
			jti: 'j1',
			type: 'refresh',
		});
		const revokeOne = jest
			.spyOn(internals, 'revokeRefreshToken')
			.mockResolvedValue(undefined);
		const revokeAll = jest.spyOn(internals, 'revokeAllUserRefreshTokens');
		const { res, clearCookie } = fakeRes();
		await expect(
			service.logoutFromCookies(reqWithRefresh('rt'), res)
		).resolves.toEqual({ success: true });
		expect(jwt.verifyAsync).toHaveBeenCalledWith('rt', {
			ignoreExpiration: true,
		});
		expect(revokeOne).toHaveBeenCalledWith('j1', 'u1');
		expect(revokeAll).not.toHaveBeenCalled();
		expect(clearCookie).toHaveBeenCalled();
	});

	/** Stored refresh tokens keyed by id; select() resolves the lookup by jti or id. */
	function chainService(rows: Row[]) {
		const ctx = makeService();
		const db = (ctx.service as unknown as { dbService: { db: Row } }).dbService
			.db;
		const lookups: Record<string, unknown>[] = [];
		db['select'] = () => ({
			from: () => ({
				where: (where: SQL) => ({
					limit: () => {
						const { params } = dialect.sqlToQuery(where);
						lookups.push({ params });
						const [key, userId] = params;
						return Promise.resolve(
							rows
								.filter(
									r =>
										(r['jti'] === key || r['id'] === key) &&
										r['userId'] === userId
								)
								.map(r => ({ id: r['id'], replacedById: r['replacedById'] }))
						);
					},
				}),
			}),
		});
		return { ...ctx, lookups };
	}

	it('revokes the successors of a token that was already rotated', async () => {
		const { internals, updates } = chainService([
			{ id: 'r1', jti: 'j1', userId: 'u1', replacedById: 'r2' },
			{ id: 'r2', jti: 'j2', userId: 'u1', replacedById: 'r3' },
			{ id: 'r3', jti: 'j3', userId: 'u1', replacedById: null },
		]);
		await internals.revokeRefreshToken('j1', 'u1');
		expect(updates).toHaveLength(1);
		expect(updates[0]?.table).toBe(refreshTokens);
		expect(updates[0]?.values['revokedAt']).toBeInstanceOf(Date);
		const { params } = toSql(updates[0]?.where) ?? { params: [] };
		// The ids in the chain, then the owner. Already revoked rows are skipped by the filter.
		expect(params).toEqual(['r1', 'r2', 'r3', 'u1']);
	});

	it('stops at another user, a cycle or the hop cap', async () => {
		const foreign = chainService([
			{ id: 'r1', jti: 'j1', userId: 'u1', replacedById: 'r2' },
			{ id: 'r2', jti: 'j2', userId: 'u2', replacedById: null },
		]);
		await foreign.internals.revokeRefreshToken('j1', 'u1');
		expect(toSql(foreign.updates[0]?.where)?.params).toEqual(['r1', 'u1']);

		const cycle = chainService([
			{ id: 'r1', jti: 'j1', userId: 'u1', replacedById: 'r2' },
			{ id: 'r2', jti: 'j2', userId: 'u1', replacedById: 'r1' },
		]);
		await cycle.internals.revokeRefreshToken('j1', 'u1');
		expect(toSql(cycle.updates[0]?.where)?.params).toEqual(['r1', 'r2', 'u1']);

		const long = Array.from({ length: 80 }, (_, i) => ({
			id: `r${i}`,
			jti: `j${i}`,
			userId: 'u1',
			replacedById: `r${i + 1}`,
		}));
		const capped = chainService(long);
		await capped.internals.revokeRefreshToken('j0', 'u1');
		expect(capped.lookups).toHaveLength(50);
		expect(toSql(capped.updates[0]?.where)?.params).toHaveLength(51);
	});

	it('revokes nothing for an unknown jti', async () => {
		const { internals, updates } = chainService([]);
		await internals.revokeRefreshToken('missing', 'u1');
		expect(updates).toHaveLength(0);
	});

	it('revokes nothing but still clears cookies for a forged token', async () => {
		const { service, internals, jwt } = makeService();
		jwt.verifyAsync.mockRejectedValue(new Error('invalid signature'));
		const revokeOne = jest.spyOn(internals, 'revokeRefreshToken');
		const revokeAll = jest.spyOn(internals, 'revokeAllUserRefreshTokens');
		const { res, clearCookie } = fakeRes();
		await service.logoutFromCookies(reqWithRefresh('forged'), res);
		expect(revokeOne).not.toHaveBeenCalled();
		expect(revokeAll).not.toHaveBeenCalled();
		expect(clearCookie).toHaveBeenCalledWith('access_token', expect.anything());
		expect(clearCookie).toHaveBeenCalledWith(
			'refresh_token',
			expect.objectContaining({ path: REFRESH_COOKIE_PATH })
		);
	});
});

describe('AuthService.validateOAuthUser', () => {
	const profile = { email: 'Owner@Example.test', googleId: 'g1' };

	function linkSetup(existing: Row) {
		const ctx = makeService({
			updateRows: values => [{ ...existing, ...values }],
		});
		jest.spyOn(ctx.internals, 'getUserByGoogleId').mockResolvedValue(null);
		const byEmail = jest
			.spyOn(ctx.internals, 'getUserByEmail')
			.mockResolvedValue(existing);
		return { ...ctx, byEmail };
	}

	it('drops the password and sessions of an unverified account before linking', async () => {
		const { service, updates, byEmail } = linkSetup({
			id: 'u1',
			email: 'owner@example.test',
			role: 'USER',
			password: 'squatter-hash',
			isEmailVerified: false,
		});
		await expect(service.validateOAuthUser(profile)).resolves.toMatchObject({
			id: 'u1',
			isEmailVerified: true,
		});
		expect(byEmail).toHaveBeenCalledWith('owner@example.test');
		const userUpdate = updates.find(u => u.table === users);
		expect(userUpdate?.values).toMatchObject({
			googleId: 'g1',
			password: null,
			isEmailVerified: true,
		});
		const tokenUpdate = updates.find(u => u.table === refreshTokens);
		expect(tokenUpdate?.values['revokedAt']).toBeInstanceOf(Date);
	});

	it('keeps the password of a verified account', async () => {
		const { service, updates } = linkSetup({
			id: 'u1',
			email: 'owner@example.test',
			role: 'USER',
			password: 'owner-hash',
			isEmailVerified: true,
		});
		await service.validateOAuthUser(profile);
		const userUpdate = updates.find(u => u.table === users);
		expect(userUpdate?.values).not.toHaveProperty('password');
		expect(updates.some(u => u.table === refreshTokens)).toBe(false);
	});
});

describe('AuthService.verifyEmail', () => {
	it('fails when the token was claimed by a concurrent request', async () => {
		const { service, internals, updates } = makeService({
			updateRows: () => [],
		});
		jest.spyOn(internals, 'getEmailVerificationTokenByHash').mockResolvedValue({
			userId: 'u1',
			usedAt: null,
			expiresAt: new Date(Date.now() + 60_000),
		});
		await expect(service.verifyEmail('raw')).rejects.toBeInstanceOf(
			UnauthorizedException
		);
		expect(updates.some(u => u.table === users)).toBe(false);
	});

	function verifyWith(pendingPasswordHash: string | null) {
		const ctx = makeService({
			updateRows: values =>
				'usedAt' in values ? [{ id: 't1', pendingPasswordHash }] : [values],
		});
		jest
			.spyOn(ctx.internals, 'getEmailVerificationTokenByHash')
			.mockResolvedValue({
				userId: 'u1',
				usedAt: null,
				expiresAt: new Date(Date.now() + 60_000),
			});
		return ctx;
	}

	it('applies the password a repeat sign-up stored on the link', async () => {
		const { service, updates } = verifyWith('pending-hash');
		await expect(service.verifyEmail('raw')).resolves.toEqual({
			success: true,
		});
		const userUpdates = updates.filter(u => u.table === users);
		expect(userUpdates.map(u => u.values)).toEqual([
			{ password: 'pending-hash' },
			{ isEmailVerified: true },
		]);
	});

	it('sets the pending password only while the account is still unverified', async () => {
		const { service, updates } = verifyWith('pending-hash');
		await service.verifyEmail('raw');
		const [passwordUpdate, verifyUpdate] = updates.filter(
			u => u.table === users
		);
		// The guarded password write runs first, so it still sees the unverified row.
		expect(toSql(passwordUpdate?.where)).toEqual(
			toSql(and(eq(users.id, 'u1'), eq(users.isEmailVerified, false)))
		);
		expect(toSql(verifyUpdate?.where)).toEqual(toSql(eq(users.id, 'u1')));
	});

	it('keeps the password for a plain link and closes every other open link', async () => {
		const { service, updates } = verifyWith(null);
		await service.verifyEmail('raw');
		const userUpdates = updates.filter(u => u.table === users);
		expect(userUpdates.map(u => u.values)).toEqual([{ isEmailVerified: true }]);
		const tokenUpdates = updates.filter(
			u => u.table === emailVerificationTokens
		);
		expect(tokenUpdates).toHaveLength(2);
	});
});
