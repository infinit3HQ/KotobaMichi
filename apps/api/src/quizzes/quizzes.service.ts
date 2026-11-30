import {
	Injectable,
	NotFoundException,
	ForbiddenException,
	BadRequestException,
} from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import { DbService } from '@/db/drizzle.service';
import { CreateQuizDto, SubmitQuizDto } from './dto';
import { quizzes, quizWords, words, quizAttempts } from '@/db/schema';
import { asc, count, desc, eq, getTableColumns, inArray } from 'drizzle-orm';
import { ProgressService } from '@/progress/progress.service';

@Injectable()
export class QuizzesService {
	constructor(
		private dbService: DbService,
		private progressService: ProgressService
	) {}
	private get db() {
		return this.dbService.db;
	}

	async create(createQuizDto: CreateQuizDto, userId: string) {
		const { wordIds = [], ...quizData } = createQuizDto;
		// Deduplicate word IDs early to avoid unique constraint violations
		const dedupedWordIds = Array.from(new Set(wordIds));

		// Verify all words exist (use deduplicated ids)
		const wordRows = await this.db.query.words.findMany({
			where: (w, { inArray }) => inArray(w.id, dedupedWordIds),
		});
		if (wordRows.length !== dedupedWordIds.length) {
			throw new BadRequestException('One or more words not found');
		}
		const quizId = uuidv7();
		await this.db.insert(quizzes).values({
			id: quizId,
			title: quizData.title,
			description: quizData.description || null,
			isPublic: !!quizData.isPublic,
			createdById: userId,
		});
		if (dedupedWordIds.length) {
			await this.db.insert(quizWords).values(
				dedupedWordIds.map(wid => ({
					id: uuidv7(),
					quizId,
					wordId: wid,
				}))
			);
		}
		return this.findOne(quizId, userId);
	}

	/**
	 * Public quizzes, newest first. Without page or limit this returns the whole
	 * list, which is what the web pages and the sitemap expect. With either one it
	 * returns a page: limit defaults to 100 and is capped at 100.
	 * The creator's id is left out because anyone can call this.
	 */
	async findAllPublic(
		options: { page?: number | undefined; limit?: number | undefined } = {}
	) {
		const publicColumns = {
			id: quizzes.id,
			title: quizzes.title,
			description: quizzes.description,
			isPublic: quizzes.isPublic,
			createdAt: quizzes.createdAt,
			updatedAt: quizzes.updatedAt,
		};
		const query = this.db
			.select(publicColumns)
			.from(quizzes)
			.where(eq(quizzes.isPublic, true))
			// The id tiebreak keeps pages stable when two quizzes share a timestamp.
			.orderBy(desc(quizzes.createdAt), desc(quizzes.id));
		if (options.page === undefined && options.limit === undefined) {
			return this.withCounts(await query);
		}
		const limit = clampInt(
			options.limit,
			DEFAULT_PUBLIC_LIMIT,
			1,
			MAX_PUBLIC_LIMIT
		);
		const page = clampInt(options.page, 1, 1, Number.MAX_SAFE_INTEGER);
		const rows = await query.limit(limit).offset((page - 1) * limit);
		return this.withCounts(rows);
	}

	async findMyQuizzes(userId: string) {
		const rows = await this.db.query.quizzes.findMany({
			where: eq(quizzes.createdById, userId),
			orderBy: (q, { desc }) => [desc(q.createdAt)],
		});
		return this.withCounts(rows);
	}

	async findOne(id: string, userId?: string) {
		const quiz = await this.db.query.quizzes.findFirst({
			where: eq(quizzes.id, id),
		});

		if (!quiz) {
			throw new NotFoundException('Quiz not found');
		}

		// Check if user can access this quiz
		if (!quiz.isPublic && quiz.createdById !== userId) {
			throw new ForbiddenException('Access denied to this quiz');
		}
		const [quizWordRows, attempts] = await Promise.all([
			this.quizWordsWithWords(quiz.id),
			this.countBy(quizAttempts, [quiz.id]),
		]);
		return {
			...quiz,
			quizWords: quizWordRows,
			_count: { attempts: attempts.get(quiz.id) ?? 0 },
		};
	}

	async remove(id: string, userId: string, userRole: string) {
		const quiz = await this.db.query.quizzes.findFirst({
			where: eq(quizzes.id, id),
			columns: { id: true, createdById: true },
		});

		if (!quiz) {
			throw new NotFoundException('Quiz not found');
		}

		// Check if user can delete this quiz (creator or admin)
		if (quiz.createdById !== userId && userRole !== 'ADMIN') {
			throw new ForbiddenException('Access denied');
		}

		await this.db.delete(quizzes).where(eq(quizzes.id, id));

		return { message: 'Quiz deleted successfully' };
	}

	async submitQuiz(id: string, submitQuizDto: SubmitQuizDto, userId: string) {
		const quiz = await this.db.query.quizzes.findFirst({
			where: eq(quizzes.id, id),
		});

		if (!quiz) {
			throw new NotFoundException('Quiz not found');
		}

		// Check if user can access this quiz
		if (!quiz.isPublic && quiz.createdById !== userId) {
			throw new ForbiddenException('Access denied to this quiz');
		}

		const { answers } = submitQuizDto;
		const attached = await this.quizWordsWithWords(quiz.id);

		// Validate that all quiz words have answers
		const submittedWordIds = answers.map(a => a.wordId);
		const requiredWordIds = attached.map(qw => qw.wordId);

		const missingAnswers = requiredWordIds.filter(
			id => !submittedWordIds.includes(id)
		);
		if (missingAnswers.length > 0) {
			throw new BadRequestException('Missing answers for some words');
		}

		// Guard against duplicate answers for the same word
		const answerIdsSet = new Set(answers.map(a => a.wordId));
		if (answerIdsSet.size !== answers.length) {
			throw new BadRequestException('Duplicate answers detected');
		}

		// Calculate score by iterating requiredWordIds so each required word is counted exactly once.
		// Ignore any extra answers the client may have sent that are not part of requiredWordIds.
		let correctAnswers = 0;
		const answerMap = new Map(answers.map(a => [a.wordId, a]));
		const results = requiredWordIds.map(wordId => {
			const quizWord = attached.find(qw => qw.wordId === wordId);
			if (!quizWord) {
				// This should not happen, but guard defensively
				throw new BadRequestException(`Invalid word ID: ${wordId}`);
			}

			const word = quizWord.word;
			const answer = answerMap.get(wordId);
			const userAnswer = answer?.answer ?? '';

			// Check if answer matches any of the word forms (case insensitive)
			const ansLower = (userAnswer || '').toLowerCase();
			const isCorrect =
				ansLower === (word.hiragana || '').toLowerCase() ||
				(word.kanji && ansLower === (word.kanji || '').toLowerCase()) ||
				ansLower === (word.english || '').toLowerCase();

			if (isCorrect) correctAnswers++;

			return {
				wordId,
				userAnswer,
				correctAnswers: [word.hiragana, word.kanji, word.english].filter(
					Boolean
				),
				isCorrect,
				word: {
					hiragana: word.hiragana,
					kanji: word.kanji,
					pronunciationUrl: word.pronunciationUrl,
					english: word.english,
				},
			};
		});

		// Guard against division-by-zero if there are no attached words
		let score = 0;
		if (attached.length > 0) {
			score = Math.round((correctAnswers / attached.length) * 100);
		}

		// Save quiz attempt
		const [attempt] = await this.db
			.insert(quizAttempts)
			.values({
				id: uuidv7(),
				userId,
				quizId: id,
				score,
				completedAt: new Date(),
				createdAt: new Date(),
				updatedAt: new Date(),
			})
			.returning();

		if (!attempt) {
			// This should not happen in practice with .returning(), but it's good practice
			// to handle the possibility that the insert operation fails silently.
			throw new Error('Failed to save quiz attempt');
		}

		// Update progress for all words in the quiz
		const correctWords = attached
			.filter(qw => results.find(r => r.wordId === qw.wordId && r.isCorrect))
			.map(qw => qw.wordId);
		const incorrectWords = attached
			.filter(qw => !results.find(r => r.wordId === qw.wordId && r.isCorrect))
			.map(qw => qw.wordId);

		await this.progressService.trackProgress(userId, correctWords, 'correct');
		await this.progressService.trackProgress(
			userId,
			incorrectWords,
			'incorrect'
		);

		return {
			message: 'Quiz submitted successfully',
			score,
			results,
			attemptId: attempt.id,
		};
	}

	/** Quiz words with their word rows, in one join. Links to deleted words are dropped. */
	private quizWordsWithWords(quizId: string) {
		return this.db
			.select({
				id: quizWords.id,
				quizId: quizWords.quizId,
				wordId: quizWords.wordId,
				word: getTableColumns(words),
			})
			.from(quizWords)
			.innerJoin(words, eq(words.id, quizWords.wordId))
			.where(eq(quizWords.quizId, quizId))
			.orderBy(asc(quizWords.id));
	}

	/** Adds word and attempt counts with one grouped query per table. */
	private async withCounts<T extends { id: string }>(rows: T[]) {
		const ids = rows.map(row => row.id);
		const [wordCounts, attemptCounts] = await Promise.all([
			this.countBy(quizWords, ids),
			this.countBy(quizAttempts, ids),
		]);
		return rows.map(row => ({
			...row,
			_count: {
				quizWords: wordCounts.get(row.id) ?? 0,
				attempts: attemptCounts.get(row.id) ?? 0,
			},
		}));
	}

	private async countBy(
		table: typeof quizWords | typeof quizAttempts,
		quizIds: string[]
	) {
		const counts = new Map<string, number>();
		if (quizIds.length === 0) return counts;
		const rows = await this.db
			.select({ quizId: table.quizId, total: count() })
			.from(table)
			.where(inArray(table.quizId, quizIds))
			.groupBy(table.quizId);
		for (const row of rows) counts.set(row.quizId, Number(row.total));
		return counts;
	}
}

const DEFAULT_PUBLIC_LIMIT = 100;
const MAX_PUBLIC_LIMIT = 100;

function clampInt(
	value: number | undefined,
	fallback: number,
	min: number,
	max: number
) {
	if (value == null || !Number.isFinite(value)) return fallback;
	return Math.min(max, Math.max(min, Math.trunc(value)));
}
