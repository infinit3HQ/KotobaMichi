-- Content tables filled by the import scripts (scripts/import-*.ts). They were in the
-- schema but never had a migration, so some databases already have them from
-- `drizzle-kit push`. Every statement is guarded so this runs on those databases too.
-- user_progress_word_idx was in the 0001 snapshot but 0001_polite_manta.sql never created it.
-- These tables have no foreign keys, so there are no constraint statements to guard.
CREATE TABLE IF NOT EXISTS "example_sentences" (
	"id" varchar(128) PRIMARY KEY NOT NULL,
	"word" text,
	"category" varchar(64) DEFAULT 'General' NOT NULL,
	"sentence_japanese" text NOT NULL,
	"sentence_romaji" text,
	"sentence_english" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "grammar_points" (
	"id" varchar(128) PRIMARY KEY NOT NULL,
	"level" varchar(8) DEFAULT 'N5' NOT NULL,
	"point" text NOT NULL,
	"meaning" text NOT NULL,
	"formation" text,
	"example_japanese" text NOT NULL,
	"example_romaji" text,
	"example_english" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "grammar_questions" (
	"id" varchar(128) PRIMARY KEY NOT NULL,
	"level" varchar(8) DEFAULT 'N5' NOT NULL,
	"type" varchar(32) NOT NULL,
	"grammar_point" text,
	"category" text,
	"sentence_before" text,
	"sentence_after" text,
	"fragments" jsonb,
	"correct_order" jsonb,
	"star_slot_index" integer,
	"options" jsonb,
	"correct_answer" text,
	"full_sentence" text NOT NULL,
	"english" text NOT NULL,
	"explanation" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "kanji_characters" (
	"id" varchar(128) PRIMARY KEY NOT NULL,
	"level" varchar(8) DEFAULT 'N5' NOT NULL,
	"character" varchar(16) NOT NULL,
	"meaning" text NOT NULL,
	"dominant_reading" text,
	"on_yomi" jsonb,
	"kun_yomi" jsonb,
	"radicals" jsonb NOT NULL,
	"mnemonic" text,
	"vocabulary" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "listening_scenarios" (
	"id" varchar(128) PRIMARY KEY NOT NULL,
	"level" varchar(8) DEFAULT 'N5' NOT NULL,
	"title" text NOT NULL,
	"category" text,
	"situation_japanese" text NOT NULL,
	"situation_english" text,
	"question_japanese" text NOT NULL,
	"question_english" text,
	"dialogue" jsonb NOT NULL,
	"options" jsonb NOT NULL,
	"correct_answer_index" integer NOT NULL,
	"explanation" text,
	"vocabulary" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "reading_passages" (
	"id" varchar(128) PRIMARY KEY NOT NULL,
	"level" varchar(8) DEFAULT 'N5' NOT NULL,
	"title" text NOT NULL,
	"passage_type" varchar(64) NOT NULL,
	"content_japanese" text NOT NULL,
	"sentences" jsonb NOT NULL,
	"content_english" text,
	"glossary" jsonb,
	"questions" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "example_sentences_word_idx" ON "example_sentences" USING btree ("word");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "example_sentences_category_idx" ON "example_sentences" USING btree ("category");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "grammar_points_level_idx" ON "grammar_points" USING btree ("level");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "grammar_questions_level_idx" ON "grammar_questions" USING btree ("level");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "kanji_characters_level_idx" ON "kanji_characters" USING btree ("level");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "kanji_characters_character_unique" ON "kanji_characters" USING btree ("character");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "listening_scenarios_level_idx" ON "listening_scenarios" USING btree ("level");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reading_passages_level_idx" ON "reading_passages" USING btree ("level");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_progress_word_idx" ON "user_progress" USING btree ("word_id");
