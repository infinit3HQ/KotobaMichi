import { getTableColumns } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { DbService } from '@/db/drizzle.service';
import * as schema from '@/db/schema';
import { mockExamAttempts } from '@/db/schema';
import type { LearningService } from '@/learning/learning.service';
import { ANSWER_KEYS } from './answer-keys';
import { MockExamsService } from './mock-exams.service';
import type { SaveMockAttemptDto } from './dto/save-mock-attempt.dto';

type Attempt = typeof mockExamAttempts.$inferSelect;

const columnNames = Object.keys(getTableColumns(mockExamAttempts));

/**
 * A pg client that records the SQL Drizzle sends and answers every statement
 * with `row`, so the real query builder runs without a database.
 */
function fakeClient(row: Attempt) {
	const statements: { text: string; params: unknown[] }[] = [];
	const client = {
		query: jest.fn(
			(config: { text: string } | string, params: unknown[] = []) => {
				const text = typeof config === 'string' ? config : config.text;
				statements.push({ text, params });
				const values = columnNames.map(
					name => (row as Record<string, unknown>)[name]
				);
				return Promise.resolve({ rows: [values], rowCount: 1 });
			}
		),
	};
	return { client, statements };
}

const examId = Object.keys(ANSWER_KEYS)[0] ?? '';

const openRow = (overrides: Partial<Attempt> = {}): Attempt => ({
	id: 'attempt-1',
	userId: 'user-1',
	examId,
	status: 'in_progress',
	sectionIndex: 1,
	sectionStartedAt: new Date('2026-10-30T12:00:00Z'),
	answers: {},
	scores: null,
	completedSections: [],
	mode: 'strict',
	pausedAt: null,
	finishedAt: null,
	createdAt: new Date('2026-10-30T11:00:00Z'),
	updatedAt: new Date('2026-10-30T12:00:00Z'),
	...overrides,
});

const dto = (sectionIndex: number): SaveMockAttemptDto => ({
	sectionIndex,
	sectionStartedAt: Date.parse('2026-10-30T12:00:00Z'),
	answers: {},
});

function service(row: Attempt) {
	const { client, statements } = fakeClient(row);
	const db = drizzle(client as never, { schema });
	return {
		service: new MockExamsService(
			{ db } as unknown as DbService,
			{} as LearningService
		),
		statements,
	};
}

describe('MockExamsService.save', () => {
	it('upserts against the partial unique index in one statement', async () => {
		const { service: mocks, statements } = service(openRow());

		await mocks.save('user-1', examId, dto(1));

		expect(statements).toHaveLength(1);
		const sql = statements[0]?.text ?? '';
		expect(sql).toMatch(/^insert into "mock_exam_attempts"/);
		// Postgres only picks a partial index as the arbiter when the predicate matches it.
		expect(sql).toContain(
			`on conflict ("user_id","exam_id") where "mock_exam_attempts"."status" = 'in_progress' do update set`
		);
		expect(sql).toMatch(/returning/);
	});

	it('returns the open sitting another request created first', async () => {
		// The conflict path: the row Postgres hands back is the existing sitting,
		// with this save's progress written onto it.
		const existing = openRow({ id: 'attempt-first', sectionIndex: 2 });
		const { service: mocks } = service(existing);

		const saved = await mocks.save('user-1', examId, dto(2));

		expect(saved.id).toBe('attempt-first');
		expect(saved.status).toBe('in_progress');
		expect(saved.sectionIndex).toBe(2);
	});

	it('rejects an unknown exam before touching the database', async () => {
		const { service: mocks, statements } = service(openRow());
		await expect(mocks.save('user-1', 'no-such-exam', dto(0))).rejects.toThrow(
			'Unknown mock exam'
		);
		expect(statements).toHaveLength(0);
	});
});
