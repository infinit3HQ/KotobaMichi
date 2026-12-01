"use client";

import { useLocale } from "@/components/organisms/locale-provider";
import { useState } from "react";
import { Button } from "@/components/atoms/button";
import { track } from "@/lib/analytics/posthog";

const questions = [
  { word: "水", reading: "みず", choices: ["Water", "Rain", "River"], answer: "Water" },
  { word: "食べる", reading: "たべる", choices: ["To drink", "To eat", "To cook"], answer: "To eat" },
  { word: "今日", reading: "きょう", choices: ["Yesterday", "Tomorrow", "Today"], answer: "Today" },
];

export function SampleDrill() {
  const { ui } = useLocale();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  function answer(word: string, choice: string) {
    if (Object.keys(answers).length === 0) track("study_sample_started", { level: "N5" });
    setAnswers((previous) => ({ ...previous, [word]: choice }));
  }
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">{ui("What do these words mean?")}</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {questions.map(({ word, reading, choices, answer: meaning }) => (
          <fieldset key={word} className="rounded-xl border bg-card p-4">
            <legend className="px-2 font-jp text-2xl" lang="ja">{word} <small>{reading}</small></legend>
            <div className="flex flex-wrap gap-2">
              {choices.map((choice) => (
                <Button key={choice} variant={answers[word] === choice ? "default" : "outline"}
                  aria-pressed={answers[word] === choice} onClick={() => answer(word, choice)}>{ui(choice)}</Button>
              ))}
            </div>
            <p aria-live="polite" className="mt-2 min-h-5 text-sm">
              {answers[word] && (answers[word] === meaning ? ui("Correct.") : ui("Try another meaning."))}
            </p>
          </fieldset>
        ))}
      </div>
    </section>
  );
}
