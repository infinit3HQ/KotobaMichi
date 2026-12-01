"use client";

import { LearningPath } from "@/components/organisms/learning-path";
import { MilestonesCard } from "@/components/organisms/milestones/milestones-card";
import { useLearning } from "@/hooks/use-learning";
import { useMockHistory } from "@/hooks/use-mock-history";

export function DashboardProgress() {
  const { summary } = useLearning();
  const { data: attempts } = useMockHistory();

  return (
    <div className="space-y-4 sm:space-y-5">
      <LearningPath levelGridClassName="min-[375px]:grid-cols-2" />
      {summary ? <MilestonesCard summary={summary} attempts={attempts ?? []} /> : null}
    </div>
  );
}
