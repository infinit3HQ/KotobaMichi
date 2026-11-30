import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { DbService } from '@/db/drizzle.service';
import { LearningService } from './learning.service';
import { learnerCards, learnerState } from '@/db/schema';
import type { GuestReviewDto } from './dto/review.dto';

type Row = Record<string, unknown> & { itemKey: string };

const dialect = new PgDialect();
const paramsOf = (where: SQL) => dialect.sqlToQuery(where).params;

/**
 * Just enough of the Drizzle surface the review path touches, for one user.
 * `hidden` card keys exist in the table but are missed by the first read, as
 * when another request inserts the card after this request read. Once an
 * insert conflicts on such a key, the row counts as committed and is visible.
 * `stateHidden` does the same for the learner_state row.
 */
function fakeDb() {
	const cards = new Map<string, Row>();
	const hidden = new Set<string>();
	let state: Record<string, unknown> | null = null;
	let stateHidden = false;
	const locks: unknown[] = [];

	const visible = () => [...cards.values()].filter(r => !hidden.has(r.itemKey));

	const selectRows = (table: unknown, where: SQL) => {
		if (table === learnerState) return state && !stateHidden ? [state] : [];
		// [userId, ...itemKeys]
		const keys = paramsOf(where).slice(1);
		return visible().filter(row => keys.includes(row.itemKey));
	};

	const updateCard = (where: SQL, values: Record<string, unknown>) => {
		const [id] = paramsOf(where);
		const current = [...cards.values()].find(row => row['id'] === id);
		if (!current) return [];
		// Mirrors the guard in the where clause: a later review on the row wins.
		const seen = current['lastSeenAt'] as Date | null | undefined;
		const at = values['lastSeenAt'] as Date;
		if (seen && seen.getTime() > at.getTime()) return [];
		const next = { ...current, ...values } as Row;
		cards.set(next.itemKey, next);
		return [next];
	};

	const db = {
		query: {
			learnerState: {
				findFirst: jest.fn(() =>
					Promise.resolve(state && !stateHidden ? state : undefined)
				),
			},
		},
		select: jest.fn(() => ({
			from: (table: unknown) => ({
				where: (where: SQL) => {
					const read = () => Promise.resolve(selectRows(table, where));
					const lock = jest.fn((mode: string) => {
						locks.push([table, mode]);
						return read();
					});
					return {
						for: lock,
						limit: () => ({ for: lock }),
						then: (ok: (rows: unknown[]) => unknown) => read().then(ok),
					};
				},
			}),
		})),
		insert: jest.fn((table: unknown) => ({
			values: (values: Record<string, unknown>) => ({
				onConflictDoNothing: () => {
					let rows: unknown[];
					if (table === learnerCards) {
						const key = (values as Row).itemKey;
						if (cards.has(key)) {
							hidden.delete(key);
							rows = [];
						} else {
							cards.set(key, values as Row);
							rows = [values];
						}
					} else if (state) {
						stateHidden = false;
						rows = [];
					} else {
						state = { ...values };
						rows = [{ userId: values['userId'] }];
					}
					return { returning: () => Promise.resolve(rows) };
				},
			}),
		})),
		update: jest.fn((table: unknown) => ({
			set: (values: Record<string, unknown>) => ({
				where: (where: SQL) => {
					let rows: unknown[] = [];
					if (table === learnerCards) rows = updateCard(where, values);
					else state = { ...(state ?? {}), ...values };
					return Object.assign(Promise.resolve(), {
						returning: () => Promise.resolve(rows),
					});
				},
			}),
		})),
	};

	const withTx = Object.assign(db, {
		transaction: jest.fn((fn: (tx: typeof db) => unknown) => fn(db)),
	});
	const service = new LearningService({ db: withTx } as unknown as DbService);

	return {
		service,
		db: withTx,
		cards,
		hidden,
		locks,
		getState: () => state,
		setState: (next: Record<string, unknown>, hide = false) => {
			state = next;
			stateHidden = hide;
		},
	};
}

/** A real stored card for `itemKey`, made by reviewing it once in a fresh store. */
async function storedCard(itemKey: string, reviewedAt: number, day: string) {
	const { service, cards } = fakeDb();
	await service.reviewBatch('user-1', {
		reviews: [review(itemKey, reviewedAt, day)],
	});
	const card = cards.get(itemKey);
	if (!card) throw new Error(`no card stored for ${itemKey}`);
	return card;
}

const DAY = 86_400_000;

function review(
	itemKey: string,
	reviewedAt: number,
	day: string,
	grade: GuestReviewDto['grade'] = 'good'
): GuestReviewDto {
	return { itemKey, level: 'N5', grade, day, reviewedAt };
}

describe('LearningService.reviewBatch', () => {
	beforeEach(() => {
		jest.useFakeTimers().setSystemTime(new Date('2026-10-30T12:00:00Z'));
	});
	afterEach(() => {
		jest.useRealTimers();
	});

	it('replays reviews oldest first and counts the streak across days', async () => {
		const { service, cards, getState } = fakeDb();
		const now = Date.now();
		const result = await service.reviewBatch('user-1', {
			reviews: [
				review('w-2', now - 1 * DAY, '2026-10-29'),
				review('w-1', now - 2 * DAY, '2026-10-28'),
				review('w-1', now - 1 * DAY + 1000, '2026-10-29'),
			],
		});
		expect(result).toEqual({ applied: 3, skipped: 0, streak: 2 });
		expect(cards.get('w-1')?.['reps']).toBe(2);
		expect(cards.get('w-2')?.['reps']).toBe(1);
		expect(getState()?.['lastActiveOn']).toBe('2026-10-29');
	});

	it('skips reviews from the future or outside the sync window', async () => {
		const { service, cards } = fakeDb();
		const now = Date.now();
		const result = await service.reviewBatch('user-1', {
			reviews: [
				review('w-1', now + DAY, '2026-10-31'),
				review('w-2', now - 400 * DAY, '2025-09-25'),
			],
		});
		expect(result.applied).toBe(0);
		expect(result.skipped).toBe(2);
		expect(cards.size).toBe(0);
	});

	it('does not rewind a card that has a newer server review', async () => {
		const { service, cards } = fakeDb();
		const now = Date.now();
		await service.review('user-1', {
			itemKey: 'w-1',
			level: 'N5',
			grade: 'good',
			day: '2026-10-30',
		});
		const before = cards.get('w-1');
		const result = await service.reviewBatch('user-1', {
			reviews: [review('w-1', now - DAY, '2026-10-29', 'again')],
		});
		expect(result).toEqual({ applied: 0, skipped: 1, streak: null });
		expect(cards.get('w-1')).toEqual(before);
	});

	it('does not reset a live streak when older guest days sync in', async () => {
		const { service, getState } = fakeDb();
		const now = Date.now();
		await service.review('user-1', {
			itemKey: 'w-1',
			level: 'N5',
			grade: 'good',
			day: '2026-10-30',
		});
		expect(getState()?.['lastActiveOn']).toBe('2026-10-30');
		await service.reviewBatch('user-1', {
			reviews: [review('w-9', now - 5 * DAY, '2026-10-25')],
		});
		expect(getState()?.['lastActiveOn']).toBe('2026-10-30');
		expect(getState()?.['streakDays']).toBe(1);
	});

	it('loads and locks every card once and runs the batch in one transaction', async () => {
		const { service, db, locks } = fakeDb();
		const now = Date.now();
		await service.reviewBatch('user-1', {
			reviews: [
				review('w-1', now - 2 * DAY, '2026-10-28'),
				review('w-2', now - DAY, '2026-10-29'),
				review('w-3', now - DAY, '2026-10-29'),
			],
		});
		expect(db.transaction).toHaveBeenCalledTimes(1);
		expect(db.select).toHaveBeenCalledTimes(1);
		expect(locks).toEqual([[learnerCards, 'update']]);
	});

	it('schedules from a card another request created after the batch read it', async () => {
		const now = Date.now();
		const winner = await storedCard('w-1', now - 3 * DAY, '2026-10-27');
		const { service, cards, hidden, locks } = fakeDb();
		cards.set('w-1', winner);
		hidden.add('w-1');
		const result = await service.reviewBatch('user-1', {
			reviews: [review('w-1', now - DAY, '2026-10-29')],
		});
		expect(result).toEqual({ applied: 1, skipped: 0, streak: 1 });
		const row = cards.get('w-1');
		expect(row?.['id']).toBe(winner['id']);
		// Built on the concurrent review, not written as a first review.
		expect(row?.['reps']).toBe((winner['reps'] as number) + 1);
		expect(row?.['lastSeenAt']).toEqual(new Date(now - DAY));
		// The prefetch, then the winning row is locked before it is rescheduled.
		expect(locks).toEqual([
			[learnerCards, 'update'],
			[learnerCards, 'update'],
		]);
	});

	it('skips a review when a concurrent request already wrote a later one', async () => {
		const now = Date.now();
		const newer = await storedCard('w-1', now - 1000, '2026-10-30');
		const { service, cards, hidden } = fakeDb();
		cards.set('w-1', newer);
		hidden.add('w-1');
		const result = await service.reviewBatch('user-1', {
			reviews: [review('w-1', now - DAY, '2026-10-29')],
		});
		expect(result).toEqual({ applied: 0, skipped: 1, streak: null });
		expect(cards.get('w-1')).toEqual(newer);
	});
});

describe('LearningService streak', () => {
	beforeEach(() => {
		jest.useFakeTimers().setSystemTime(new Date('2026-10-30T12:00:00Z'));
	});
	afterEach(() => {
		jest.useRealTimers();
	});

	it('creates the state row on the first review', async () => {
		const { service, getState } = fakeDb();
		const result = await service.review('user-1', {
			itemKey: 'w-1',
			level: 'N5',
			grade: 'good',
			day: '2026-10-30',
		});
		expect(result.streak).toBe(1);
		expect(getState()).toMatchObject({
			userId: 'user-1',
			streakDays: 1,
			lastActiveOn: '2026-10-30',
		});
	});

	it('builds on a state row another request created first instead of overwriting it', async () => {
		const { service, getState, setState, locks } = fakeDb();
		// Created concurrently after this request found no row.
		setState(
			{
				userId: 'user-1',
				streakDays: 5,
				streakFreezes: 1,
				lastActiveOn: '2026-10-29',
			},
			true
		);
		const result = await service.review('user-1', {
			itemKey: 'w-1',
			level: 'N5',
			grade: 'good',
			day: '2026-10-30',
		});
		expect(result.streak).toBe(6);
		expect(getState()).toMatchObject({
			streakDays: 6,
			streakFreezes: 1,
			lastActiveOn: '2026-10-30',
		});
		expect(locks).toContainEqual([learnerState, 'update']);
	});
});
