import { ConflictException, NotFoundException } from '@nestjs/common';
import type { DbService } from '@/db/drizzle.service';
import { computeContentHash } from './content-hash.util';
import { WordsService } from './words.service';

const stored = {
	id: 'w-1',
	hiragana: 'いぬ',
	kanji: '犬',
	romaji: 'inu',
	english: 'dog',
	contentHash: computeContentHash('いぬ', '犬', 'dog'),
};

function fakeDb(updateError?: Error, row: typeof stored | null = stored) {
	const sets: Record<string, unknown>[] = [];
	const locks: string[] = [];
	const db = {
		select: jest.fn(() => ({
			from: () => ({
				where: () => ({
					limit: () => ({
						for: (mode: string) => {
							locks.push(mode);
							return Promise.resolve(row ? [row] : []);
						},
					}),
				}),
			}),
		})),
		update: jest.fn(() => ({
			set: (values: Record<string, unknown>) => {
				sets.push(values);
				return {
					where: () => ({
						returning: () =>
							updateError
								? Promise.reject(updateError)
								: Promise.resolve([{ ...stored, ...values }]),
					}),
				};
			},
		})),
	};
	const withTx = Object.assign(db, {
		transaction: jest.fn((fn: (tx: typeof db) => unknown) => fn(db)),
	});
	const service = new WordsService({ db: withTx } as unknown as DbService);
	return { service, sets, locks, db: withTx };
}

describe('WordsService.update', () => {
	it('recomputes the content hash from the merged word', async () => {
		const { service, sets } = fakeDb();
		await service.update('w-1', { english: 'Hound' });
		expect(sets[0]?.['contentHash']).toBe(
			computeContentHash('いぬ', '犬', 'Hound')
		);
	});

	it('hashes without kanji when the kanji is cleared', async () => {
		const { service, sets } = fakeDb();
		await service.update('w-1', { kanji: '' });
		expect(sets[0]?.['contentHash']).toBe(
			computeContentHash('いぬ', null, 'dog')
		);
	});

	it('keeps the same hash when only other fields change', async () => {
		const { service, sets } = fakeDb();
		await service.update('w-1', { romaji: 'inu!' });
		expect(sets[0]?.['contentHash']).toBe(stored.contentHash);
	});

	it('maps a hash collision with another word to 409', async () => {
		const { service } = fakeDb(
			Object.assign(new Error('duplicate key'), { code: '23505' })
		);
		await expect(
			service.update('w-1', { hiragana: 'ねこ', kanji: '猫', english: 'cat' })
		).rejects.toBeInstanceOf(ConflictException);
	});

	it('sees the unique violation through the Drizzle error wrapper', async () => {
		const wrapped = Object.assign(new Error('Failed query'), {
			cause: { code: '23505' },
		});
		const { service } = fakeDb(wrapped);
		await expect(
			service.update('w-1', { english: 'cat' })
		).rejects.toBeInstanceOf(ConflictException);
	});

	it('reads the word with a row lock and writes it in the same transaction', async () => {
		const { service, locks, db, sets } = fakeDb();
		await service.update('w-1', { english: 'Hound' });
		expect(db.transaction).toHaveBeenCalledTimes(1);
		expect(locks).toEqual(['update']);
		expect(sets).toHaveLength(1);
	});

	it('returns 404 and writes nothing for a missing word', async () => {
		const { service, sets } = fakeDb(undefined, null);
		await expect(
			service.update('missing', { english: 'cat' })
		).rejects.toBeInstanceOf(NotFoundException);
		expect(sets).toHaveLength(0);
	});
});
