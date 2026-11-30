import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export const MAX_WORDS_PAGE_SIZE = 200;

/** Query string for GET /words. Non-numeric or out-of-range values are rejected with 400. */
export class ListWordsQueryDto {
	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	page: number = 1;

	@IsOptional()
	@Type(() => Number)
	@IsInt()
	@Min(1)
	@Max(MAX_WORDS_PAGE_SIZE)
	limit: number = 10;
}
