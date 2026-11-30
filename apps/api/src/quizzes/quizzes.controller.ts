import {
	Controller,
	Get,
	Post,
	Body,
	Param,
	Delete,
	UseGuards,
	Req,
	Query,
} from '@nestjs/common';
import { QuizzesService } from './quizzes.service';
import { CreateQuizDto, SubmitQuizDto } from './dto';
import { JwtAuthGuard } from '../auth/jwt-auth/jwt-auth.guard';
import type { AuthenticatedRequest } from '../auth/types';

@Controller('quizzes')
export class QuizzesController {
	constructor(private readonly quizzesService: QuizzesService) {}

	@Post()
	@UseGuards(JwtAuthGuard)
	create(
		@Body() createQuizDto: CreateQuizDto,
		@Req() req: AuthenticatedRequest
	) {
		return this.quizzesService.create(createQuizDto, req.user.userId);
	}

	@Get()
	findAllPublic(@Query('page') page?: string, @Query('limit') limit?: string) {
		// No page and no limit means the full list. Otherwise the service clamps
		// these, so a non-numeric value falls back to its default.
		return this.quizzesService.findAllPublic({
			page: page === undefined ? undefined : Number(page),
			limit: limit === undefined ? undefined : Number(limit),
		});
	}

	@Get('my-quizzes')
	@UseGuards(JwtAuthGuard)
	findMyQuizzes(@Req() req: AuthenticatedRequest) {
		return this.quizzesService.findMyQuizzes(req.user.userId);
	}

	@Get(':id')
	@UseGuards(JwtAuthGuard)
	findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
		return this.quizzesService.findOne(id, req.user.userId);
	}

	@Delete(':id')
	@UseGuards(JwtAuthGuard)
	remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
		return this.quizzesService.remove(id, req.user.userId, req.user.role);
	}

	@Post(':id/submit')
	@UseGuards(JwtAuthGuard)
	submitQuiz(
		@Param('id') id: string,
		@Body() submitQuizDto: SubmitQuizDto,
		@Req() req: AuthenticatedRequest
	) {
		return this.quizzesService.submitQuiz(id, submitQuizDto, req.user.userId);
	}
}
