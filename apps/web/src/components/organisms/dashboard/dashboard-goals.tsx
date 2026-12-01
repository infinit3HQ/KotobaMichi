"use client";

import { ExamCountdown } from "@/components/organisms/goal/exam-countdown";
import { GoalSettingsCard } from "@/components/organisms/goal/goal-settings-card";
import { useLearning } from "@/hooks/use-learning";
import { useMockHistory } from "@/hooks/use-mock-history";

export function DashboardGoals() {
  const { summary } = useLearning();
  const { data: attempts } = useMockHistory();

  return (
    <div className="mx-auto max-w-3xl space-y-4 sm:space-y-5">
      <GoalSettingsCard />
      {summary?.goal?.targetLevel ? <ExamCountdown summary={summary} attempts={attempts ?? []} /> : null}
    </div>
  );
}
