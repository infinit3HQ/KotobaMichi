import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ListWordsQueryDto } from './list-words-query.dto';

// The same options main.ts gives the global pipe.
const pipe = new ValidationPipe({
	whitelist: true,
	forbidNonWhitelisted: true,
	transform: true,
});

function parse(query: Record<string, string>) {
	return pipe.transform(query, {
		type: 'query',
		metatype: ListWordsQueryDto,
	}) as Promise<ListWordsQueryDto>;
}

describe('ListWordsQueryDto', () => {
	it('defaults to page 1 of 10', async () => {
		await expect(parse({})).resolves.toMatchObject({ page: 1, limit: 10 });
	});

	it('turns numeric strings into numbers', async () => {
		await expect(parse({ page: '3', limit: '25' })).resolves.toMatchObject({
			page: 3,
			limit: 25,
		});
	});

	it('accepts the 200-word page the quiz builders ask for', async () => {
		await expect(parse({ page: '1', limit: '200' })).resolves.toMatchObject({
			page: 1,
			limit: 200,
		});
	});

	it.each([
		{ page: 'abc' },
		{ page: '0' },
		{ page: '1.5' },
		{ limit: '0' },
		{ limit: '201' },
		{ limit: 'ten' },
	])('rejects %p with 400', async query => {
		await expect(parse(query)).rejects.toBeInstanceOf(BadRequestException);
	});
});
