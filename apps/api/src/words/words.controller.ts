import {
	Controller,
	Get,
	Post,
	Body,
	Patch,
	Param,
	Delete,
	Query,
	UseGuards,
	UploadedFile,
	UseInterceptors,
	BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { WordsService } from './words.service';
import { CreateWordDto } from './dto/create-word.dto';
import { UpdateWordDto } from './dto/update-word.dto';
import { CsvImportService } from './csv-import.service';
import { BulkImportResultDto, ImportStatsDto } from './dto/bulk-import.dto';
import { ListWordsQueryDto } from './dto/list-words-query.dto';
import { JwtAuthGuard } from '@/auth/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '@/auth/roles/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { UserRole } from '@/auth/roles/roles.constants';

const MAX_CSV_UPLOAD_BYTES = 10 * 1024 * 1024;
// Browsers and OSes label CSV files inconsistently, so the extension must be .csv
// and the reported type must be one of these.
const CSV_MIME_TYPES = new Set([
	'text/csv',
	'application/csv',
	'text/plain',
	'application/vnd.ms-excel',
	'application/octet-stream',
]);

/** The multer memory-storage fields this controller reads. */
type UploadedCsv = { originalname: string; mimetype: string; buffer: Buffer };

function isCsvUpload(file: UploadedCsv) {
	const name = (file.originalname ?? '').toLowerCase();
	return name.endsWith('.csv') && CSV_MIME_TYPES.has(file.mimetype);
}

@Controller('words')
export class WordsController {
	constructor(
		private readonly wordsService: WordsService,
		private readonly csvImportService: CsvImportService
	) {}

	@Post()
	@UseGuards(JwtAuthGuard, RolesGuard)
	@Roles(UserRole.ADMIN)
	create(@Body() createWordDto: CreateWordDto) {
		return this.wordsService.create(createWordDto);
	}

	@Get()
	findAll(@Query() query: ListWordsQueryDto) {
		return this.wordsService.findAll(query.page, query.limit);
	}

	@Get(':id')
	findOne(@Param('id') id: string) {
		return this.wordsService.findOne(id);
	}

	@Patch(':id')
	@UseGuards(JwtAuthGuard, RolesGuard)
	@Roles(UserRole.ADMIN)
	update(@Param('id') id: string, @Body() updateWordDto: UpdateWordDto) {
		return this.wordsService.update(id, updateWordDto);
	}

	@Delete(':id')
	@UseGuards(JwtAuthGuard, RolesGuard)
	@Roles(UserRole.ADMIN)
	remove(@Param('id') id: string) {
		return this.wordsService.remove(id);
	}

	// CSV Import endpoints
	@Post('import/csv')
	@UseGuards(JwtAuthGuard, RolesGuard)
	@Roles(UserRole.ADMIN)
	async importFromCsv(
		@Body('filePath') filePath: string
	): Promise<BulkImportResultDto> {
		return this.csvImportService.importFromCsv(filePath);
	}

	// New: CSV upload endpoint (multipart/form-data)
	@Post('import/upload')
	@UseGuards(JwtAuthGuard, RolesGuard)
	@Roles(UserRole.ADMIN)
	@UseInterceptors(
		FileInterceptor('file', {
			// Multer answers 413 Payload Too Large past this size.
			limits: { fileSize: MAX_CSV_UPLOAD_BYTES, files: 1 },
		})
	)
	async importFromUpload(
		@UploadedFile() file?: UploadedCsv
	): Promise<BulkImportResultDto> {
		if (!file) {
			throw new BadRequestException('CSV file is required (field name: file)');
		}
		if (!isCsvUpload(file)) {
			throw new BadRequestException('Only .csv files can be imported');
		}
		// file.buffer is a Buffer when using memory storage
		return this.csvImportService.importFromCsvContent(file.buffer);
	}

	@Get('import/stats')
	@UseGuards(JwtAuthGuard, RolesGuard)
	@Roles(UserRole.ADMIN)
	async getImportStats(): Promise<ImportStatsDto> {
		const stats = await this.csvImportService.getImportStats();
		return {
			...stats,
			lastImportTime: stats.lastImportTime ? stats.lastImportTime : null,
		};
	}

	@Delete('import/clear-all')
	@UseGuards(JwtAuthGuard, RolesGuard)
	@Roles(UserRole.ADMIN)
	async clearAllWords(): Promise<{ deletedCount: number }> {
		const deletedCount = await this.csvImportService.clearAllWords();
		return { deletedCount };
	}
}
