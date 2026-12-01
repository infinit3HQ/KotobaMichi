"use client";

import { useLocale } from "@/components/organisms/locale-provider";
import { useState } from "react";
import { Button } from "@/components/atoms/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/atoms/card";
import { SegmentedControl } from "@/components/molecules/segmented-control";
import { cn } from "@/lib/utils";
import { KANA_ROWS, ALL_KANA_CHARS, type KanaCharacter } from "@/data/kana";
import { speakJapanese, playSfx } from "@/lib/audio";
import { Play, Square, Volume2 } from "lucide-react";

interface KanaMasterModeProps {
  soundEnabled: boolean;
  speechRate: number;
}

type ScriptType = "hiragana" | "katakana";

const SCRIPT_OPTIONS = [
  { value: "hiragana", label: "Hiragana" },
  { value: "katakana", label: "Katakana" },
] as const;

export function KanaMasterMode({
  soundEnabled,
  speechRate,
}: KanaMasterModeProps) {
  const { ui } = useLocale();
  const [scriptType, setScriptType] = useState<ScriptType>("hiragana");
  const [round, setRound] = useState<KanaCharacter[]>([]);
  const [index, setIndex] = useState(0);
  const [missed, setMissed] = useState<KanaCharacter[]>([]);
  const [lastWrong, setLastWrong] = useState<string | null>(null);
  const currentPrompt = round[index];
  const finished = round.length > 0 && !currentPrompt;

  function startRound(pool = ALL_KANA_CHARS) {
    const remaining = [...pool];
    const prompts: KanaCharacter[] = [];
    while (remaining.length && prompts.length < 5) {
      const pick = Math.floor(Math.random() * remaining.length);
      prompts.push(remaining.splice(pick, 1)[0]);
    }
    setRound(prompts);
    setIndex(0);
    setMissed([]);
    setLastWrong(null);
    if (soundEnabled) speakJapanese(prompts[0][scriptType], { rate: speechRate });
  }

  function onKanaClick(char: KanaCharacter) {
    if (!currentPrompt) {
      speakJapanese(char[scriptType], { rate: speechRate });
      return;
    }
    if (char !== currentPrompt) {
      if (!lastWrong) setMissed([...missed, currentPrompt]);
      setLastWrong(char.romaji);
      if (soundEnabled) playSfx("wrong");
      return;
    }
    setLastWrong(null);
    setIndex(index + 1);
    if (soundEnabled) {
      playSfx("correct");
      const next = round[index + 1];
      if (next) speakJapanese(next[scriptType], { rate: speechRate });
    }
  }

  return (
    <Card className="gap-5 py-5 sm:py-6">
      <CardHeader className="gap-4 px-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <CardTitle className="text-base tracking-tight">{ui("Kana challenge")}</CardTitle>
            <CardDescription>{ui("Tap a character to hear it, or test yourself on five readings.")}</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              value={scriptType}
              onValueChange={(script) => {
                setScriptType(script);
                setRound([]);
                setLastWrong(null);
              }}
              options={SCRIPT_OPTIONS.map((option) => ({ ...option, label: ui(option.label) }))}
              ariaLabel={ui("Script")}
            />
            <Button
              variant={currentPrompt ? "secondary" : "default"}
              onClick={() => {
                if (currentPrompt) {
                  setRound([]);
                  setLastWrong(null);
                } else startRound();
              }}
            >
              {currentPrompt ? <Square /> : <Play />}
              {currentPrompt ? ui("Stop round") : finished ? ui("New round") : ui("Start round")}
            </Button>
          </div>
        </div>

        {currentPrompt ? (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-primary/10 px-3 py-2"
            aria-live="polite"
          >
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" className="size-8 text-primary" onClick={() => speakJapanese(currentPrompt[scriptType], { rate: speechRate })} aria-label={ui("Play the sound again")}>
                <Volume2 />
              </Button>
              <span className="text-sm">{ui("Find")} <span className="font-mono font-semibold text-primary">{currentPrompt.romaji}</span>
              </span>
              {lastWrong ? <span className="text-sm text-destructive">{ui("That was")} {lastWrong}{ui(". Try again.")}</span> : null}
            </div>
            <span className="text-sm text-muted-foreground">{ui("Character")} <span className="font-mono font-semibold tabular-nums text-foreground">{ui("{0} of {1}", index + 1, round.length)}</span>
            </span>
          </div>
        ) : finished ? (
          <div className="space-y-2 rounded-lg bg-primary/10 p-4" role="status">
            <p className="font-semibold">{ui("Round complete")}</p>
            <p className="text-sm">{ui("{0} of {1} correct on the first try.", round.length - missed.length, round.length)}</p>
            {missed.length > 0 && (
              <>
                <p className="font-jp">{missed.map((char) => char[scriptType] + " · " + char.romaji).join("　")}</p>
                <Button variant="outline" onClick={() => startRound(missed)}>{ui("Retry missed characters")}</Button>
              </>
            )}
          </div>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-4 px-4 sm:px-6">
        {KANA_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="space-y-1.5">
            <p className="text-xs text-muted-foreground">{ui(row.name)}</p>
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {row.chars.map((char, cIdx) => (
                <Button
                  key={cIdx}
                  type="button"
                  variant="outline"
                  onClick={() => onKanaClick(char)}
                  aria-label={currentPrompt ? char[scriptType] : `${char[scriptType]} ${char.romaji}`}
                  className={cn(
                    "h-auto min-h-14 min-w-0 flex-col gap-1 rounded-lg bg-card p-1.5 shadow-none transition-colors hover:border-primary/40 sm:p-2.5 dark:border-border dark:bg-card",
                    lastWrong === char.romaji && "border-destructive bg-destructive/10 dark:border-destructive dark:bg-destructive/10"
                  )}
                >
                  <span lang="ja" className="font-jp text-2xl font-bold sm:text-3xl">
                    {char[scriptType]}
                  </span>
                  {!currentPrompt && <span className="font-mono text-xs text-muted-foreground">{char.romaji}</span>}
                </Button>
              ))}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
