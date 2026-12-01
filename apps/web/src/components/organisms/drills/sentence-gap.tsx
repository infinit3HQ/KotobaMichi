"use client";

import { useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { useLocale } from "@/components/organisms/locale-provider";
import { EXAMPLE_SENTENCES, type ExampleSentence } from "@/data/sentences";
import { lessonText } from "@/lib/i18n/content-si";
import { speakJapanese } from "@/lib/audio";

type Question = { sentence: ExampleSentence; options: string[] };

export function makeGapQuestion(pool: ExampleSentence[], previousId?: string): Question {
  const others = pool.filter((s) => s.id !== previousId);
  const candidates = others.length ? others : pool;
  const sentence = candidates[Math.floor(Math.random() * candidates.length)];
  const distractors = [...new Set(EXAMPLE_SENTENCES
    .filter((s) => s.category === sentence.category && s.word && !sentence.ja.includes(s.word))
    .map((s) => s.word))];
  const options = [sentence.word];
  while (distractors.length && options.length < 4) {
    const [word] = distractors.splice(Math.floor(Math.random() * distractors.length), 1);
    options.splice(Math.floor(Math.random() * (options.length + 1)), 0, word);
  }
  return { sentence, options };
}

export function SentenceGap({ pool, speechRate, onClose }: {
  pool: ExampleSentence[];
  speechRate: number;
  onClose: () => void;
}) {
  const { locale, ui } = useLocale();
  const [question, setQuestion] = useState(() => makeGapQuestion(pool));
  const [answer, setAnswer] = useState<string | null>(null);
  const { sentence, options } = question;
  const text = answer ? sentence.ja : sentence.ja.split(sentence.word).join("［　］");

  return (
    <Card className="gap-4 border-primary/40 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">{ui("Choose the missing word")}</h3>
        <Button size="sm" variant="ghost" onClick={onClose}>{ui("Close")}</Button>
      </div>
      <div className="space-y-2" aria-live="polite">
        <p lang="ja" className="font-jp text-2xl leading-relaxed">{text}</p>
        <p className="text-sm text-muted-foreground">{lessonText(locale, sentence.en)}</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {options.map((word) => (
          <Button key={word} variant={answer && word === sentence.word ? "default" : "outline"}
            disabled={answer !== null} lang="ja" className="font-jp h-auto min-h-11 whitespace-normal"
            onClick={() => setAnswer(word)}>{word}</Button>
        ))}
      </div>
      {answer && (
        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
          <p role="status" className="w-full text-sm font-medium">
            {answer === sentence.word ? ui("Correct") : ui("The missing word is")} · {sentence.word}
          </p>
          {pool.length > 1 && <Button onClick={() => { setQuestion(makeGapQuestion(pool, sentence.id)); setAnswer(null); }}>
            {ui("Next sentence")}
          </Button>}
          <Button variant="outline" onClick={() => speakJapanese(sentence.ja, { rate: speechRate })}>
            <Volume2 />{ui("Hear the sentence")}
          </Button>
        </div>
      )}
    </Card>
  );
}
