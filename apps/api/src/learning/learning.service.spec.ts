import type { DbService } from '@/db/drizzle.service';
import { LearningService } from './learning.service';
import { learnerCards } from '@/db/schema';
import type { GuestReviewDto, ReviewDto } from './dto/review.dto';

type Row = Record<string, unknown> & { itemKey: string };

type ConflictConfig = { set: Record<string, unknown> };

/**
 * Just enough of the Drizzle surface the review path touches.
 * One user, so reads ignore the where clause beyond the item key we track.
 * `hidden` keys exist in the table but are missed by reads, as when another
 * request inserts the card between this request's read and its write.
 */
function fakeDb() {
	const cards = new Map<string, Row>();
	const hidden = new Set<string>();
	let state: Record<string, unknown> | null = null;
	let pendingKey: string | null = null;

	const visible = () => [...cards.values()].filter(r => !hidden.has(r.itemKey));

	const upsertCard = (values: Row, config: ConflictConfig) => {
		const current = cards.get(values.itemKey);
		if (!current) {
			cards.set(values.itemKey, values);
			return [values];
		}
		// Mirrors the setWhere guard: a later review on the row wins.
		const seen = current['lastSeenAt'] as Date | null | undefined;
		const at = values['lastSeenAt'] as Date;
		if (seen && seen.getTime() > at.getTime()) return [];
		const next = { ...current, ...config.set } as Row;
		cards.set(values.itemKey, next);
		return [next];
	};

	const db = {
		query: {
			learnerCards: {
				findFirst: jest.fn(() =>
					Promise.resolve(
						visible().find(row => row.itemKey === pendingKey) ?? undefined
					)
				),
			},
			learnerState: {
				findFirst: jest.fn(() => Promise.resolve(state ?? undefined)),
			},
		},
		select: jest.fn(() => ({
			from: () => ({ where: () => Promise.resolve(visible()) }),
		})),
		insert: jest.fn((table: unknown) => ({
			values: (values: Record<string, unknown>) => ({
				onConflictDoUpdate: (config: ConflictConfig) => {
					if (table === learnerCards) {
						const rows = upsertCard(values as Row, config);
						return { returning: () => Promise.resolve(rows) };
					}
					state = state ? { ...state, ...config.set } : { ...values };
					return Promise.resolve();
				},
			}),
		})),
		update: jest.fn(() => ({
			set: (values: Record<string, unknown>) => ({
				where: () => {
					state = { ...(state ?? {}), ...values };
					return Promise.resolve();
				},
			}),
		})),
	};

	const withTx = Object.assign(db, {
		transaction: jest.fn((fn: (tx: typeof db) => unknown) => fn(db)),
	});
	const service = new LearningService({ db: withTx } as unknown as DbService);
	// Route the single-review findFirst on learner_cards to the item being reviewed.
	const original = service.review.bind(service);
	service.review = (userId: string, dto: ReviewDto) => {
		pendingKey = dto.itemKey;
		return original(userId, dto);
	};

	return { service, db: withTx, cards, hidden, getState: () => state };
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

	it('loads every card once and runs the batch in one transaction', async () => {
		const { service, db } = fakeDb();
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
		expect(db.query.learnerCards.findFirst).not.toHaveBeenCalled();
	});

	it('updates a card another request created after the batch read it', async () => {
		const { service, cards, hidden } = fakeDb();
		const now = Date.now();
		cards.set('w-1', {
			itemKey: 'w-1',
			reps: 1,
			lastSeenAt: new Date(now - 3 * DAY),
		});
		hidden.add('w-1');
		const result = await service.reviewBatch('user-1', {
			reviews: [review('w-1', now - DAY, '2026-10-29')],
		});
		expect(result).toEqual({ applied: 1, skipped: 0, streak: 1 });
		expect(cards.get('w-1')?.['lastSeenAt']).toEqual(new Date(now - DAY));
	});

	it('skips a review when a concurrent request already wrote a later one', async () => {
		const { service, cards, hidden } = fakeDb();
		const now = Date.now();
		const newer = {
			itemKey: 'w-1',
			reps: 3,
			lastSeenAt: new Date(now - 1000),
		};
		cards.set('w-1', newer);
		hidden.add('w-1');
		const result = await service.reviewBatch('user-1', {
			reviews: [review('w-1', now - DAY, '2026-10-29')],
		});
		expect(result).toEqual({ applied: 0, skipped: 1, streak: null });
		expect(cards.get('w-1')).toEqual(newer);
	});
});
