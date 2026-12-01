"use client";

import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import type { JLPTLevel } from "@/data/grammar";
import { speakJapanese } from "@/lib/audio";
import { PageHeader, SectionHeading } from "@/components/molecules/page-header";
import { Button } from "@/components/atoms/button";
import { SegmentedControl } from "@/components/molecules/segmented-control";
import { useLocale } from "@/components/organisms/locale-provider";
import { ActiveDrill } from "@/components/organisms/practice/active-drill";
import { DrillPicker } from "@/components/organisms/practice/drill-picker";
import {
  PRACTICE_LEVELS,
  isPracticeLevel,
  isPracticeMode,
  type PracticeMode,
} from "@/components/organisms/practice/drills";
import { NORMAL_RATE, SLOW_RATE, VoiceControls } from "@/components/organisms/practice/voice-controls";
import { track } from "@/lib/analytics/posthog";
import { useLearning } from "@/hooks/use-learning";

export default function PracticeDojoPage() {
  const { t } = useLocale();
  const { summary } = useLearning();
  const [mode, setMode] = useState<PracticeMode>("sprint");
  const [selectedLevel, setSelectedLevel] = useState<JLPTLevel>("N5");
  const [selectedTopic, setSelectedTopic] = useState<string>("All");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [speechRate, setSpeechRate] = useState<number>(NORMAL_RATE);
  const savedLevel = summary?.place?.level;
  const savedMode = summary?.place?.mode;
  const drillHeading = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const level = params.get("level");
    const nextMode = params.get("mode");
    if (isPracticeLevel(level)) setSelectedLevel(level);
    if (isPracticeMode(nextMode)) setMode(nextMode);
  }, []);

  const selectDrill = (next: PracticeMode) => {
    track("practice_drill_selected", { drill: next, level: selectedLevel });
    setMode(next);
  };

  const selectLevel = (level: JLPTLevel) => {
    track("practice_level_selected", { level, drill: mode });
    setSelectedLevel(level);
    setSelectedTopic("All");
  };

  const toggleSpeed = () => {
    const nextRate = speechRate === NORMAL_RATE ? SLOW_RATE : NORMAL_RATE;
    setSpeechRate(nextRate);
    if (soundEnabled) speakJapanese("こんにちは", { rate: nextRate });
  };

  const levelOptions = PRACTICE_LEVELS.map((level) => ({ value: level, label: level }));

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        eyebrow="道場"
        title={t.practice.title}
        className="pb-4"
        actions={
          isPracticeLevel(savedLevel) &&
          isPracticeMode(savedMode) &&
          (savedLevel !== selectedLevel || savedMode !== mode) ? (
            <Button
              variant="outline"
              onClick={() => {
                selectLevel(savedLevel);
                setMode(savedMode);
                drillHeading.current?.focus();
              }}
            >
              <Play />
              {t.path.continue} {savedLevel} · {t.practice.drills[savedMode].title}
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          value={selectedLevel}
          onValueChange={selectLevel}
          options={levelOptions}
          ariaLabel={t.practice.levelLabel}
          className="w-full sm:w-fit"
          fullWidth
        />
        <DrillPicker value={mode} onSelect={selectDrill} />
        <VoiceControls
          speechRate={speechRate}
          soundEnabled={soundEnabled}
          onToggleSpeed={toggleSpeed}
          onToggleSound={() => setSoundEnabled((enabled) => !enabled)}
        />
      </div>

      <section className="space-y-3" aria-labelledby="active-drill-heading">
        <SectionHeading
          title={<span ref={drillHeading} id="active-drill-heading" tabIndex={-1}>{t.practice.drills[mode].title}</span>}
          meta={mode === "kana" ? undefined : selectedLevel}
        />
        <ActiveDrill
          mode={mode}
          level={selectedLevel}
          topic={selectedTopic}
          onSelectTopic={setSelectedTopic}
          soundEnabled={soundEnabled}
          speechRate={speechRate}
        />
      </section>
    </div>
  );
}
