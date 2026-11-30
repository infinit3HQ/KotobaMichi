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
 * A pg client that records the SQL Drizzle sends, so the real query builder
 * runs without a database. Each statement is answered with the rows `respond`
 * returns for it; by default every statement gets `row`.
 */
function fakeClient(
	row: Attempt,
	respond: (text: string) => Attempt[] = () => [row]
) {
	const statements: { text: string; params: unknown[] }[] = [];
	const client = {
		query: jest.fn(
			(config: { text: string } | string, params: unknown[] = []) => {
				const text = typeof config === 'string' ? config : config.text;
				statements.push({ text, params });
				const rows = respond(text).map(attempt =>
					columnNames.map(name => (attempt as Record<string, unknown>)[name])
				);
				return Promise.resolve({ rows, rowCount: rows.length });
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

function service(row: Attempt, respond?: (text: string) => Attempt[]) {
	const { client, statements } = fakeClient(row, respond);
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

describe('MockExamsService.finish', () => {
	const firstQuestion = Object.keys(ANSWER_KEYS[examId] ?? {})[0] ?? '';
	const payload = (startedAt = '2026-10-30T12:00:00Z'): SaveMockAttemptDto => ({
		sectionIndex: 2,
		sectionStartedAt: Date.parse(startedAt),
		answers: { [firstQuestion]: 2 },
		mode: 'practice',
	});
	const finishedRow = (overrides: Partial<Attempt> = {}) =>
		openRow({
			id: 'attempt-done',
			status: 'finished',
			answers: { [firstQuestion]: 2 },
			mode: 'practice',
			finishedAt: new Date(Date.now() - 60_000),
			...overrides,
		});

	/** Answers the open-sitting lookup with `open` and the repeat lookup with `repeat`. */
	function finishWith(open: Attempt | null, repeat: Attempt | null) {
		return service(openRow(), text => {
			if (/^(begin|commit|rollback)/.test(text)) return [];
			if (text.includes('pg_advisory_xact_lock')) return [];
			if (text.startsWith('select') && text.includes('for update')) {
				return open ? [open] : [];
			}
			if (text.startsWith('select')) return repeat ? [repeat] : [];
			if (text.startsWith('update')) {
				return [{ ...(open ?? openRow()), status: 'finished' }];
			}
			if (text.startsWith('insert')) {
				return [finishedRow({ id: 'attempt-inserted' })];
			}
			return [];
		});
	}
	const kinds = (statements: { text: string }[]) =>
		statements.map(s => s.text.split(' ')[0]);

	it('finishes the open sitting inside a transaction serialised per exam', async () => {
		const { service: mocks, statements } = finishWith(openRow(), null);

		const result = await mocks.finish('user-1', examId, payload());

		expect(result).toMatchObject({ id: 'attempt-1', status: 'finished' });
		expect(kinds(statements)).toEqual([
			'begin',
			'select',
			'select',
			'update',
			'commit',
		]);
		expect(statements[1]?.text).toContain('pg_advisory_xact_lock');
		expect(statements[1]?.params).toEqual([`mock-finish:user-1:${examId}`]);
		expect(statements[2]?.text).toMatch(/for update$/);
	});

	it('returns the sitting a lost first request already finished instead of a duplicate', async () => {
		const { service: mocks, statements } = finishWith(null, finishedRow());

		const result = await mocks.finish('user-1', examId, payload());

		expect(result.id).toBe('attempt-done');
		expect(statements.some(s => s.text.startsWith('insert'))).toBe(false);
		const lookup = statements[3];
		expect(lookup?.text).toContain('"mock_exam_attempts"."finished_at" >= $');
		expect(lookup?.text).toContain('"mock_exam_attempts"."mode" = $');
		expect(lookup?.text).toContain('"mock_exam_attempts"."answers" = $');
		expect(lookup?.text).toContain('::jsonb');
		expect(lookup?.params).toContain('practice');
		expect(lookup?.params).toContain(JSON.stringify({ [firstQuestion]: 2 }));
		// The window starts ten minutes back.
		const since = lookup?.params.find(
			p => typeof p === 'string' && /T/.test(p)
		);
		const age = Date.now() - Date.parse(String(since));
		expect(age).toBeGreaterThanOrEqual(10 * 60_000 - 1000);
		expect(age).toBeLessThan(10 * 60_000 + 5000);
	});

	it('inserts a finished sitting when nothing is open and nothing matches', async () => {
		const { service: mocks, statements } = finishWith(null, null);

		const result = await mocks.finish('user-1', examId, payload());

		expect(result.id).toBe('attempt-inserted');
		expect(kinds(statements)).toEqual([
			'begin',
			'select',
			'select',
			'select',
			'insert',
			'commit',
		]);
	});

	it('keeps a newer open sitting when a stale tab finishes an older one', async () => {
		const newer = openRow({
			id: 'attempt-newer',
			sectionStartedAt: new Date('2026-10-30T13:00:00Z'),
		});
		const { service: mocks, statements } = finishWith(newer, null);

		const result = await mocks.finish(
			'user-1',
			examId,
			payload('2026-10-30T12:00:00Z')
		);

		expect(result.id).toBe('attempt-inserted');
		expect(statements.some(s => s.text.startsWith('update'))).toBe(false);
		expect(statements.some(s => s.text.startsWith('insert'))).toBe(true);
	});

	it('returns the stale finish it already stored when that tab retries', async () => {
		const newer = openRow({
			id: 'attempt-newer',
			sectionStartedAt: new Date('2026-10-30T13:00:00Z'),
		});
		const { service: mocks, statements } = finishWith(newer, finishedRow());

		const result = await mocks.finish('user-1', examId, payload());

		expect(result.id).toBe('attempt-done');
		expect(statements.some(s => /^(update|insert)/.test(s.text))).toBe(false);
	});
});
