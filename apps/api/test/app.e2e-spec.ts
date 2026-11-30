import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { DbService } from './../src/db/drizzle.service';

// Smoke test: boots the whole app against a real, migrated database.
// It only reads E2E_DATABASE_URL, so it never falls back to the DATABASE_URL in apps/api/.env.
// Locally: see "Testing" in CONTRIBUTING.md. In CI: the migrations job in .github/workflows/ci.yml.
const databaseUrl = process.env['E2E_DATABASE_URL'];

describe('App (e2e)', () => {
	let app: INestApplication<App>;

	beforeAll(async () => {
		if (!databaseUrl) {
			throw new Error(
				'Set E2E_DATABASE_URL to a throwaway, migrated database to run the e2e tests.'
			);
		}
		process.env['DATABASE_URL'] = databaseUrl;
		process.env['JWT_SECRET'] ??=
			'e2e-jwt-secret-that-is-at-least-32-characters';

		const moduleFixture: TestingModule = await Test.createTestingModule({
			imports: [AppModule],
		}).compile();

		app = moduleFixture.createNestApplication();
		// Same prefix as src/main.ts
		app.setGlobalPrefix('v1/');
		await app.init();
	});

	afterAll(async () => {
		await app?.close();
	});

	it('GET /v1/health returns ok', async () => {
		const res = await request(app.getHttpServer())
			.get('/v1/health')
			.expect(200);
		const body = res.body as { status: string; timestamp: string };
		expect(body.status).toBe('ok');
		expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
	});

	it('reaches the database', async () => {
		await expect(app.get(DbService).healthCheck()).resolves.toBe(true);
	});
});
