import type { DbService } from '@/db/drizzle.service';
import type { ProgressService } from '@/progress/progress.service';
import { quizAttempts, quizWords, quizzes } from '@/db/schema';
import { desc } from 'drizzle-orm';
import { QuizzesService } from './quizzes.service';

type Rows = Record<string, unknown>[];

type Chain = {
	table: unknown;
	fields: Record<string, unknown> | undefined;
	calls: Record<string, unknown[][]>;
};

/**
 * A select builder that records each call and resolves to whatever
 * `resolve` returns for the table it was read from.
 */
function fakeDb(resolve: (chain: Chain) => Rows) {
	const chains: Chain[] = [];
	const select = jest.fn((fields?: Record<string, unknown>) => {
		const chain: Chain = { table: undefined, fields, calls: {} };
		chains.push(chain);
		const builder: Record<string, unknown> = {};
		for (const method of [
			'from',
			'where',
			'innerJoin',
			'groupBy',
			'orderBy',
			'limit',
			'offset',
		]) {
			builder[method] = (...args: unknown[]) => {
				if (method === 'from') chain.table = args[0];
				(chain.calls[method] ??= []).push(args);
				return builder;
			};
		}
		builder['then'] = (
			onFulfilled: (rows: Rows) => unknown,
			onRejected: (reason: unknown) => unknown
		) => Promise.resolve(resolve(chain)).then(onFulfilled, onRejected);
		return builder;
	});
	const db = {
		select,
		query: {
			quizzes: { findMany: jest.fn(), findFirst: jest.fn() },
		},
	};
	const service = new QuizzesService(
		{ db } as unknown as DbService,
		{} as ProgressService
	);
	return { service, db, chains };
}

const quiz = (id: string) => ({
	id,
	title: `Quiz ${id}`,
	description: null,
	isPublic: true,
	createdById: 'owner-1',
	createdAt: new Date('2026-01-01T00:00:00Z'),
	updatedAt: new Date('2026-01-01T00:00:00Z'),
});

/** Grouped counts: q-1 has 3 words and 2 attempts, q-2 has none of either. */
function countsResolver(listRows: Rows) {
	return (chain: Chain): Rows => {
		if (chain.table === quizzes) return listRows;
		if (chain.table === quizWords) return [{ quizId: 'q-1', total: 3 }];
		if (chain.table === quizAttempts) return [{ quizId: 'q-1', total: '2' }];
		return [];
	};
}

describe('QuizzesService.findAllPublic', () => {
	it('counts words and attempts with one grouped query each', async () => {
		const { service, chains } = fakeDb(
			countsResolver([omitOwner(quiz('q-1')), omitOwner(quiz('q-2'))])
		);

		const result = await service.findAllPublic();

		expect(result).toHaveLength(2);
		expect(result[0]?._count).toEqual({ quizWords: 3, attempts: 2 });
		expect(result[1]?._count).toEqual({ quizWords: 0, attempts: 0 });
		// One list query plus one grouped count per table, however many quizzes.
		expect(chains).toHaveLength(3);
		const countChains = chains.filter(c => c.table !== quizzes);
		expect(countChains.map(c => c.calls['groupBy']?.[0]?.[0])).toEqual([
			quizWords.quizId,
			quizAttempts.quizId,
		]);
	});

	it('does not select or return the creator id', async () => {
		const { service, chains } = fakeDb(
			countsResolver([omitOwner(quiz('q-1'))])
		);

		const result = await service.findAllPublic();

		const listChain = chains.find(c => c.table === quizzes);
		expect(listChain?.fields).toBeDefined();
		expect(Object.keys(listChain?.fields ?? {})).not.toContain('createdById');
		expect(result[0]).not.toHaveProperty('createdById');
	});

	it('returns every public quiz when neither page nor limit is given', async () => {
		const { service, chains } = fakeDb(() => []);

		await service.findAllPublic();
		await service.findAllPublic({});
		await service.findAllPublic({ page: undefined, limit: undefined });

		expect(chains).toHaveLength(3);
		for (const chain of chains) {
			expect(chain.calls['limit']).toBeUndefined();
			expect(chain.calls['offset']).toBeUndefined();
		}
	});

	it('pages with a default and maximum of 100 once page or limit is given', async () => {
		const { service, chains } = fakeDb(() => []);

		await service.findAllPublic({ page: 1 });
		await service.findAllPublic({ limit: 20 });
		await service.findAllPublic({ page: 3, limit: 500 });
		await service.findAllPublic({ page: 2, limit: 10 });
		await service.findAllPublic({ page: Number.NaN });

		const pages = chains.map(c => [
			c.calls['limit']?.[0]?.[0],
			c.calls['offset']?.[0]?.[0],
		]);
		expect(pages).toEqual([
			[100, 0],
			[20, 0],
			[100, 200],
			[10, 10],
			[100, 0],
		]);
	});

	it('orders newest first with the id as a tiebreak', async () => {
		const { service, chains } = fakeDb(() => []);

		await service.findAllPublic({ page: 1 });

		const orderBy = chains[0]?.calls['orderBy']?.[0] ?? [];
		expect(orderBy).toHaveLength(2);
		expect(orderBy).toEqual([desc(quizzes.createdAt), desc(quizzes.id)]);
	});

	it('skips the count queries when there are no quizzes', async () => {
		const { service, chains } = fakeDb(() => []);
		await expect(service.findAllPublic()).resolves.toEqual([]);
		expect(chains).toHaveLength(1);
	});
});

describe('QuizzesService.findMyQuizzes', () => {
	it('keeps the creator id for the owner and adds grouped counts', async () => {
		const { service, db, chains } = fakeDb(countsResolver([]));
		db.query.quizzes.findMany.mockResolvedValue([quiz('q-1'), quiz('q-2')]);

		const result = await service.findMyQuizzes('owner-1');

		expect(result.map(q => q.createdById)).toEqual(['owner-1', 'owner-1']);
		expect(result[0]?._count).toEqual({ quizWords: 3, attempts: 2 });
		expect(chains).toHaveLength(2);
	});
});

describe('QuizzesService.findOne', () => {
	it('loads the quiz words with one join', async () => {
		const word = { id: 'w-1', hiragana: 'いぬ', english: 'dog' };
		const { service, db, chains } = fakeDb(chain => {
			if (chain.table === quizWords) {
				return [{ id: 'qw-1', quizId: 'q-1', wordId: 'w-1', word }];
			}
			if (chain.table === quizAttempts) return [{ quizId: 'q-1', total: 4 }];
			return [];
		});
		db.query.quizzes.findFirst.mockResolvedValue(quiz('q-1'));

		const result = await service.findOne('q-1', 'someone');

		expect(result.quizWords).toEqual([
			{ id: 'qw-1', quizId: 'q-1', wordId: 'w-1', word },
		]);
		expect(result._count).toEqual({ attempts: 4 });
		const wordChain = chains.find(c => c.table === quizWords);
		expect(wordChain?.calls['innerJoin']).toHaveLength(1);
		expect(chains).toHaveLength(2);
	});
});

function omitOwner(row: ReturnType<typeof quiz>): Record<string, unknown> {
	const rest: Partial<ReturnType<typeof quiz>> = { ...row };
	delete rest.createdById;
	return rest;
}
