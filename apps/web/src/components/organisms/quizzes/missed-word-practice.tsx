"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { useLocale } from "@/components/organisms/locale-provider";
import { lessonText, sinhalaWordGloss } from "@/lib/i18n/content-si";
import type { SubmitResultItem } from "@/types/api";

type RecallFocus = "reveal" | "remembered" | "start";

export function MissedWordPractice({ items }: { items: SubmitResultItem[] }) {
  const { locale, t, ui } = useLocale();
  const missed = items.filter((item) => !item.isCorrect);
  const [queue, setQueue] = useState<SubmitResultItem[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const revealRef = useRef<HTMLButtonElement>(null);
  const rememberedRef = useRef<HTMLButtonElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const [pendingFocus, setPendingFocus] = useState<RecallFocus | null>(null);
  const current = queue?.[0];

  useEffect(() => {
    if (!pendingFocus) return;
    const button = pendingFocus === "remembered" ? rememberedRef.current : pendingFocus === "reveal" ? revealRef.current : startRef.current;
    button?.focus();
    setPendingFocus(null);
  }, [pendingFocus, revealed, current, queue]);

  if (!missed.length) return null;

  function rate(remembered: boolean) {
    if (!current || !queue) return;
    const remaining = queue.slice(1);
    if (!remembered) remaining.push(current);
    setPendingFocus(remaining.length ? "reveal" : "start");
    setQueue(remaining);
    setRevealed(false);
  }

  const si = locale === "si";
  return (
    <Card className="gap-3 border-primary/30 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{ui("Practice missed words")}</h2>
        <span className="text-sm tabular-nums text-muted-foreground">{t.quizzes.wordCount(queue?.length ?? missed.length)}</span>
      </div>
      {current ? (
        <>
          <div aria-live="polite" className="space-y-2">
            <p className="text-sm text-muted-foreground">{ui("What does this word mean?")}</p>
            <p lang="ja" className="font-jp text-3xl">{current.word.kanji || current.word.hiragana || current.word.romaji}</p>
            {revealed && <p>{si ? sinhalaWordGloss(current.word) ?? lessonText(locale, current.word.english) : current.word.english}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {revealed ? (
              <>
                <Button ref={rememberedRef} onClick={() => rate(true)}>{ui("Remembered")}</Button>
                <Button variant="outline" onClick={() => rate(false)}>{ui("Ask me again")}</Button>
              </>
            ) : <Button ref={revealRef} onClick={() => { setPendingFocus("remembered"); setRevealed(true); }}>{ui("Reveal meaning")}</Button>}
            <Button variant="ghost" onClick={() => { setPendingFocus("start"); setQueue(null); setRevealed(false); }}>{ui("Stop")}</Button>
          </div>
        </>
      ) : (
        <>
          {queue && <p role="status">{ui("You recalled every word in this round.")}</p>}
          <Button ref={startRef} className="w-fit" onClick={() => { setPendingFocus("reveal"); setQueue(missed); setRevealed(false); }}>{ui("Start recall round")}</Button>
        </>
      )}
    </Card>
  );
}
