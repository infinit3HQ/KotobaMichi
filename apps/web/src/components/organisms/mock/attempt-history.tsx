"use client";

import { useLocale } from "@/components/organisms/locale-provider";
import { Eye } from "lucide-react";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card } from "@/components/atoms/card";
import { Skeleton } from "@/components/atoms/skeleton";
import { SectionHeading } from "@/components/molecules/page-header";
import { useMockExamHistory } from "@/hooks/use-mock-exam-history";
import type { RemoteMockAttempt } from "@/lib/mock-attempts";
import { modeFromSave } from "@/lib/mock-clock";
import { type MockExam, formatPoints, paperPoints } from "@/lib/mock-exam";
import { completedFromSave, summarizeSitting } from "@/lib/mock-sitting";

const dateOptions = {
  dateStyle: "medium",
  timeStyle: "short",
} as const;

/** The sections a finished attempt closed, in paper order. */
export function attemptCompleted(exam: MockExam, attempt: RemoteMockAttempt) {
  return completedFromSave(exam, { ...attempt, finished: true });
}

function AttemptRow({
  exam,
  attempt,
  latest,
  onReview,
}: {
  exam: MockExam;
  attempt: RemoteMockAttempt;
  latest: boolean;
  onReview: (attempt: RemoteMockAttempt) => void;
}) {
  const { ui, selectedLocale } = useLocale();
  const completed = attemptCompleted(exam, attempt);
  const summary = summarizeSitting(exam, attempt.answers ?? {}, completed);
  const practice = modeFromSave(attempt.mode) === "practice";
  const taken = summary.sections.filter((section) => section.taken);
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 first:border-t-0 sm:px-5">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium">
            {attempt.finishedAt ? new Date(attempt.finishedAt).toLocaleString(selectedLocale, dateOptions) : ui("Finished")}
          </p>
          {latest ? <Badge variant="secondary">{ui("Latest")}</Badge> : null}
          {practice ? <Badge variant="outline">{ui("Practice")}</Badge> : null}
        </div>
        <p className="text-xs text-muted-foreground">
          {summary.total != null ? (
            <>
              <span className="font-mono tabular-nums text-foreground">
                {formatPoints(summary.total)}/{paperPoints(exam.sections.length)}
              </span>
              {" · "}
              {summary.passes ? ui("Above the practice line") : ui("Under the practice line")}
            </>
          ) : (
            <span className="font-jp">
              {taken
                .map((section) => `${section.title} ${formatPoints(section.points ?? 0)}`)
                .join("、") || ui("No section scored")}
            </span>
          )}
        </p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={() => onReview(attempt)}>
        <Eye />{ui("Review")}</Button>
    </li>
  );
}

/** Past finished sittings of this exam, each one opening its marks and marked paper. */
export function MockAttemptHistory({
  exam,
  onReview,
}: {
  exam: MockExam;
  onReview: (attempt: RemoteMockAttempt) => void;
}) {
  const { ui } = useLocale();
  const history = useMockExamHistory(exam.id);
  if (history.isPending && history.fetchStatus === "idle") return null;
  if (history.isPending) {
    return (
      <section className="space-y-3">
        <SectionHeading title={ui("Past attempts")} />
        <Skeleton className="h-16 rounded-xl" />
      </section>
    );
  }
  if (history.isError && !history.data) {
    return (
      <section className="space-y-3">
        <SectionHeading title={ui("Past attempts")} />
        <Card className="gap-0 py-0">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <p className="text-sm text-muted-foreground">{ui("Could not load your past attempts.")}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void history.refetch()} disabled={history.isFetching}>{ui("Try again")}</Button>
          </div>
        </Card>
      </section>
    );
  }
  const attempts = history.data ?? [];
  if (attempts.length === 0) return null;
  return (
    <section className="space-y-3">
      <SectionHeading
        title={ui("Past attempts")}
        meta={`${attempts.length} ${attempts.length === 1 ? ui("sitting") : ui("sittings")}`}
      />
      <Card className="gap-0 py-0">
        <ul>
          {attempts.map((attempt, index) => (
            <AttemptRow
              key={attempt.id}
              exam={exam}
              attempt={attempt}
              latest={index === 0}
              onReview={onReview}
            />
          ))}
        </ul>
      </Card>
    </section>
  );
}
