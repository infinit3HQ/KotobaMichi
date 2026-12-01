"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/atoms/button";
import { EmptyState } from "@/components/molecules/empty-state";
import { useState, type ReactNode } from "react";
import type { CatalogLevel } from "./catalog-types";
import { useLocale } from "@/components/organisms/locale-provider";
import { useVocabCatalogState } from "@/hooks/use-vocab-catalog";

const WordsCatalog = dynamic(() => import("./words-catalog").then((module) => module.WordsCatalog));

function FullCatalog({ level, children }: { level: CatalogLevel; children: ReactNode }) {
  const { t } = useLocale();
  const { catalog, failed, retry } = useVocabCatalogState();

  if (failed) {
    return (
      <EmptyState
        icon={AlertCircle}
        title={t.words.errorTitle}
        description={t.words.errorDesc}
        action={<Button onClick={retry}>{t.words.retry}</Button>}
      />
    );
  }

  if (!catalog) return <div aria-busy="true">{children}</div>;

  return <WordsCatalog vocab={catalog} initialLevel={level} />;
}

export function VocabularyBrowser({ level, header, children }: { level: CatalogLevel; header: ReactNode; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  const { selectedLocale, t } = useLocale();
  if (expanded) return <FullCatalog level={level}>{header}{children}</FullCatalog>;
  return (
    <div className="space-y-5">
      {header}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setExpanded(true)}>
          {selectedLocale === "si" ? "සියලු වචන සොයන්න සහ පෙරන්න" : "Open vocabulary search and flashcards"}
        </Button>
        <Button asChild variant="outline">
          <Link href={level === "ALL" ? "/practice" : `/practice?level=${level}`}>{t.words.practice}</Link>
        </Button>
      </div>
      {children}
    </div>
  );
}
