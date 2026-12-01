import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { ALL_TANOS_WORDS, getTanosWordsByLevel } from "@/data/vocab-tanos";
import { VocabularyBrowser } from "@/components/organisms/catalog/vocabulary-browser";
import { JLPT_LEVELS, type CatalogLevel } from "@/components/organisms/catalog/catalog-types";
import { PageHeader } from "@/components/molecules/page-header";
import { loadSinhalaContent, sinhalaWordGloss, lessonText } from "@/lib/i18n/content-si";
import { dictionaries } from "@/lib/i18n/dictionary";
import { LOCALE_COOKIE, parseLocale } from "@/lib/i18n/locale-cookie";

const PAGE_SIZE = 12;

function wordsUrl(level: CatalogLevel, page = 1) {
  const params = new URLSearchParams();
  if (level !== "ALL") params.set("level", level);
  if (page > 1) params.set("page", String(page));
  return params.size ? `/words?${params}` : "/words";
}

type Props = { searchParams: Promise<{ level?: string; page?: string }> };

async function selection({ searchParams }: Props) {
  const params = await searchParams;
  const level = JLPT_LEVELS.find((value) => value === params.level) ?? "ALL";
  const words = level === "ALL" ? ALL_TANOS_WORDS : getTanosWordsByLevel(level);
  const pages = Math.ceil(words.length / PAGE_SIZE);
  const page = Math.max(1, Math.min(pages, Math.floor(Number(params.page)) || 1));
  return { level, words, pages, page } as const;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { level, page } = await selection(props);
  const title = level === "ALL" ? "Japanese vocabulary" : `JLPT ${level} vocabulary`;
  return {
    title: page === 1 ? title : `${title} · Page ${page}`,
    alternates: { canonical: wordsUrl(level, page) },
  };
}

export default async function WordsPage(props: Props) {
  const { level, words, pages, page } = await selection(props);
  const locale = parseLocale((await cookies()).get(LOCALE_COOKIE)?.value) ?? "en";
  if (locale === "si") await loadSinhalaContent();
  const copy = dictionaries[locale].words;
  const levels: CatalogLevel[] = ["ALL", ...JLPT_LEVELS];
  const linkStyle = "font-medium text-primary underline underline-offset-4";
  return (
    <VocabularyBrowser key={level + page} level={level} header={
      <PageHeader eyebrow="語彙" title={copy.title}
        description={level === "ALL" ? copy.description(words.length.toLocaleString("en-US")) : copy.levelDescription(words.length.toLocaleString("en-US"), level)} />
    }>
      <nav aria-label={copy.levelLabel} className="flex flex-wrap gap-4">
        {levels.map((value) => <Link key={value} href={wordsUrl(value)} prefetch={false}
          aria-current={level === value ? "page" : undefined} className={linkStyle}>
          {value === "ALL" ? copy.allLevels : value}
        </Link>)}
      </nav>
      <dl className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {words.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((word) => (
          <div key={word.id} className="border-t py-3">
            <dt className="font-jp text-xl" lang="ja">{word.kanji || word.hiragana}
              {word.kanji && <small className="ml-2 text-muted-foreground">{word.hiragana}</small>}
            </dt>
            <dd className="text-sm" lang={locale}>{locale === "si" ? sinhalaWordGloss(word) ?? lessonText(locale, word.english) : word.english}</dd>
          </div>
        ))}
      </dl>
      <nav aria-label={locale === "si" ? "පිටු" : "Vocabulary pages"} className="flex items-center gap-5 text-sm">
        {page > 1 && <Link className={linkStyle} href={wordsUrl(level, page - 1)} rel="prev">{locale === "si" ? "පෙර" : "Previous"}</Link>}
        <span>{page} / {pages}</span>
        {page < pages && <Link className={linkStyle} href={wordsUrl(level, page + 1)} rel="next">{locale === "si" ? "ඊළඟ" : "Next"}</Link>}
      </nav>
    </VocabularyBrowser>
  );
}
