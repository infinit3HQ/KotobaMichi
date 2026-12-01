"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/atoms/select";
import { useLocale } from "@/components/organisms/locale-provider";
import { DRILL_ICONS, DRILL_IDS, isPracticeMode, type PracticeMode } from "./drills";

export function DrillPicker({ value, onSelect }: { value: PracticeMode; onSelect: (mode: PracticeMode) => void }) {
  const { t } = useLocale();
  return (
    <Select value={value} onValueChange={(next) => { if (isPracticeMode(next)) onSelect(next); }}>
      <SelectTrigger aria-label={t.practice.changeDrill} className="min-w-0 flex-1 sm:flex-none">
        <SelectValue>{t.practice.drills[value].title}</SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-72">
        {DRILL_IDS.map((id) => {
          const Icon = DRILL_ICONS[id];
          const drill = t.practice.drills[id];
          return (
            <SelectItem key={id} value={id} textValue={drill.title}>
              <Icon aria-hidden />
              <span>
                <span className="block">{drill.title}</span>
                <span className="block text-xs text-muted-foreground">{drill.subtitle}</span>
              </span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}
