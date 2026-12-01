"use client";

import { useLocale } from "@/components/organisms/locale-provider";
import { useMemo, useState } from "react";
import { SegmentedControl } from "@/components/molecules/segmented-control";
import { JLPT_READING_PASSAGES } from "@/data/reading";
import { EXAMPLE_SENTENCES } from "@/data/sentences";
import type { JLPTLevel } from "@/data/grammar";
import { DrillToolbar } from "@/components/organisms/drills/drill-ui";
import { ReadingPassageDrill } from "@/components/organisms/drills/reading-passage";
import { ReadingShadowing } from "@/components/organisms/drills/reading-shadowing";

interface ReadingSanctuaryModeProps {
  selectedLevel: JLPTLevel;
  soundEnabled: boolean;
  speechRate: number;
}

type ReadingView = "passages" | "shadowing";

export function ReadingSanctuaryMode({ selectedLevel, soundEnabled, speechRate }: ReadingSanctuaryModeProps) {
  const { ui } = useLocale();
  const [viewTab, setViewTab] = useState<ReadingView>("passages");

  const passageCount = useMemo(
    () => JLPT_READING_PASSAGES.filter((p) => p.level === selectedLevel).length,
    [selectedLevel]
  );

  const meta =
    viewTab === "passages"
      ? ui("{0} · {1} passages", selectedLevel, passageCount)
      : ui("{0} sentences", EXAMPLE_SENTENCES.length.toLocaleString());

  return (
    <div className="space-y-4">
      <DrillToolbar
        control={
          <SegmentedControl<ReadingView>
            value={viewTab}
            onValueChange={setViewTab}
            ariaLabel={ui("Reading practice type")}
            fullWidth
            className="sm:w-fit"
            options={[
              { value: "passages", label: ui("Passages") },
              { value: "shadowing", label: ui("Sentences") },
            ]}
          />
        }
        meta={meta}
      />

      {/* Both views stay mounted so switching back keeps your place. */}
      <div hidden={viewTab !== "passages"}>
        <ReadingPassageDrill
          key={selectedLevel}
          selectedLevel={selectedLevel}
          soundEnabled={soundEnabled}
          speechRate={speechRate}
        />
      </div>
      <div hidden={viewTab !== "shadowing"}>
        <ReadingShadowing speechRate={speechRate} />
      </div>
    </div>
  );
}
