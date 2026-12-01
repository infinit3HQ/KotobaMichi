"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, Flag } from "lucide-react";
import { Alert, AlertDescription } from "@/components/atoms/alert";
import { Button } from "@/components/atoms/button";
import { Card, CardContent } from "@/components/atoms/card";
import { examCountdownLabel } from "@/components/organisms/goal/exam-countdown";
import { useLocale } from "@/components/organisms/locale-provider";
import { useMilestoneToasts } from "@/components/organisms/milestones/milestones-card";
import { TodayPlan, TodayPlanSkeleton } from "@/components/organisms/today/today-plan";
import { useLearning } from "@/hooks/use-learning";
import { useLoopText } from "@/hooks/use-loop-text";
import { useMockHistory } from "@/hooks/use-mock-history";
import { drillForSection, predictPass, toDay } from "@/lib/exam-plan";
import { milestones } from "@/lib/milestones";
import { planLevel } from "@/lib/today";

export function DashboardToday() {
  const { t, selectedLocale } = useLocale();
  const text = useLoopText();
  const { summary, ready } = useLearning();
  const history = useMockHistory();
  const attempts = history.data;
  const earned = useMemo(
    () => (summary && attempts ? milestones(summary, attempts) : null),
    [summary, attempts],
  );
  useMilestoneToasts(earned);

  if (!summary) {
    return ready ? (
      <Alert variant="destructive">
        <CircleAlert />
        <AlertDescription>{t.path.loadError}</AlertDescription>
      </Alert>
    ) : <TodayPlanSkeleton />;
  }

  const goal = summary.goal;
  const weakDrill = drillForSection(predictPass(attempts ?? [], planLevel(summary))?.weakest ?? null);
  const date = new Date();
  const countdown = examCountdownLabel(text, goal?.examDate ?? null, toDay(date)) ?? text.countdown.noDate;
  const today = new Intl.DateTimeFormat(selectedLocale, { weekday: "long", month: "long", day: "numeric" }).format(date);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
      <TodayPlan summary={summary} weakDrill={weakDrill} dateLabel={today} />
      <Card className="gap-0 py-0">
        <CardContent className="space-y-4 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Flag aria-hidden className="size-4 text-primary" />
            {text.goal.title}
          </h2>
          {goal?.targetLevel ? (
            <div className="space-y-1">
              <p className="text-3xl font-semibold tracking-tight">JLPT {goal.targetLevel}</p>
              <p className="text-sm text-muted-foreground">{countdown}</p>
            </div>
          ) : null}
          <Button asChild variant="outline">
            <Link href="/dashboard/goals">
              {goal?.targetLevel ? t.dashboard.viewExamPlan : text.today.setGoal}
              <ArrowRight />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
