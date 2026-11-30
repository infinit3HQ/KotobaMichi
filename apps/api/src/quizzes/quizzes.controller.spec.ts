import type { AuthenticatedRequest } from '../auth/types';
import { QuizzesController } from './quizzes.controller';
import type { QuizzesService } from './quizzes.service';
import type { CreateQuizDto, SubmitQuizDto } from './dto';

describe('QuizzesController', () => {
	const service = {
		create: jest.fn(),
		findAllPublic: jest.fn(),
		findMyQuizzes: jest.fn(),
		findOne: jest.fn(),
		remove: jest.fn(),
		submitQuiz: jest.fn(),
	};
	const controller = new QuizzesController(
		service as unknown as QuizzesService
	);
	// Shape produced by JwtStrategy.validate.
	const req = {
		user: { userId: 'u1', email: 'a@example.test', role: 'USER' },
	} as AuthenticatedRequest;

	beforeEach(() => jest.clearAllMocks());

	it('passes the JWT userId to every user-scoped call', () => {
		const createDto = {} as CreateQuizDto;
		const submitDto = {} as SubmitQuizDto;
		void controller.create(createDto, req);
		void controller.findMyQuizzes(req);
		void controller.findOne('q1', req);
		void controller.remove('q1', req);
		void controller.submitQuiz('q1', submitDto, req);

		expect(service.create).toHaveBeenCalledWith(createDto, 'u1');
		expect(service.findMyQuizzes).toHaveBeenCalledWith('u1');
		expect(service.findOne).toHaveBeenCalledWith('q1', 'u1');
		expect(service.remove).toHaveBeenCalledWith('q1', 'u1', 'USER');
		expect(service.submitQuiz).toHaveBeenCalledWith('q1', submitDto, 'u1');
	});

	it('lists every public quiz when no paging is asked for', () => {
		void controller.findAllPublic();
		expect(service.findAllPublic).toHaveBeenCalledWith({
			page: undefined,
			limit: undefined,
		});
	});

	it('passes page and limit from the query string', () => {
		void controller.findAllPublic('2', '20');
		expect(service.findAllPublic).toHaveBeenCalledWith({ page: 2, limit: 20 });
	});

	it('passes a lone page through so the service pages with its default limit', () => {
		void controller.findAllPublic('3');
		expect(service.findAllPublic).toHaveBeenCalledWith({
			page: 3,
			limit: undefined,
		});
	});
});
