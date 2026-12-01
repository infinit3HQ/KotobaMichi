"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, ClipboardList, Timer } from "lucide-react";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Skeleton } from "@/components/atoms/skeleton";
import { EmptyState } from "@/components/molecules/empty-state";
import { useLocale } from "@/components/organisms/locale-provider";
import { QueryError } from "@/components/organisms/quizzes/query-error";
import { useMockHistory } from "@/hooks/use-mock-history";
import { api } from "@/lib/api";
import type { RemoteMockAttempt } from "@/lib/mock-attempts";
import type { UserAttemptsResponse } from "@/types/api";
import { SectionCard } from "@/components/molecules/section-card";

function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="divide-y divide-border" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-3 py-3">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-28 bg-muted" />
            <Skeleton className="h-3 w-36 bg-muted" />
          </div>
          <Skeleton className="h-8 w-16 bg-muted" />
        </div>
      ))}
    </div>
  );
}

function formatDate(value: string | number, locale: string) {
  return new Date(value).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

export function QuizAttemptsCard() {
  const { selectedLocale, ui, t } = useLocale();
  const query = useQuery({
    queryKey: ["users", "me", "attempts", { page: 1, limit: 10 }],
    queryFn: async () =>
      (await api.get<UserAttemptsResponse>("/users/me/attempts", { params: { page: 1, limit: 10 } })).data,
  });

  return (
    <SectionCard title={ui("Recent quiz attempts")} description={ui("Your last ten quiz scores.")}>
      {query.isLoading ? (
        <RowsSkeleton />
      ) : query.isError ? (
        <QueryError title={ui("Couldn't load your attempts")} onRetry={() => query.refetch()} retryLabel={t.quizzes.retry} />
      ) : query.data && query.data.attempts.length > 0 ? (
        <ul className="divide-y divide-border">
          {query.data.attempts.map((attempt) => (
            <li key={attempt.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium tabular-nums">{attempt.score}%</p>
                <p className="text-xs text-muted-foreground">{formatDate(attempt.completedAt, selectedLocale)}</p>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/results/${attempt.id}`}>{ui("View")}<ChevronRight />
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={ClipboardList}
          title={ui("No quiz attempts yet")}
          description={ui("Finished quizzes and their scores will appear here.")}
          action={
            <Button asChild variant="outline">
              <Link href="/quizzes">{t.nav.quizzes}</Link>
            </Button>
          }
        />
      )}
    </SectionCard>
  );
}

function examLabel(examId: string) {
  const [level, year, month] = examId.split("-");
  return level && year && month ? `${level.toUpperCase()} · ${year}-${month}` : examId;
}

function MockAttemptRow({ attempt }: { attempt: RemoteMockAttempt }) {
  const { selectedLocale, ui } = useLocale();
  const scores = attempt.scores ?? [];
  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0 space-y-1.5">
        <p className="text-sm font-medium">{examLabel(attempt.examId)}</p>
        <p className="text-xs text-muted-foreground">
          {attempt.finishedAt ? formatDate(attempt.finishedAt, selectedLocale) : ui("In progress")}
        </p>
        {scores.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {scores.map((score) => (
              <Badge key={score.id} variant="outline" className="font-normal tabular-nums">
                <span className="font-jp">{score.title}</span> {score.correct}/{score.total}
              </Badge>
            ))}
          </div>
        ) : null}
      </div>
      <Button asChild variant="ghost" size="sm">
        <Link href={`/mock/${attempt.examId}`}>{ui("Open")}<ChevronRight />
        </Link>
      </Button>
    </li>
  );
}

export function MockHistoryCard() {
  const { ui, t } = useLocale();
  const query = useMockHistory();

  return (
    <SectionCard title={ui("Mock exam history")} description={ui("Sittings saved to your account.")}>
      {query.isLoading ? (
        <RowsSkeleton />
      ) : query.isError ? (
        <QueryError title={ui("Couldn't load your mock exams")} onRetry={() => query.refetch()} retryLabel={t.quizzes.retry} />
      ) : query.data && query.data.length > 0 ? (
        <ul className="divide-y divide-border">
          {query.data.slice(0, 10).map((attempt) => (
            <MockAttemptRow key={attempt.id} attempt={attempt} />
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={Timer}
          title={ui("No mock exams yet")}
          description={ui("Sit a mock exam and your section scores will be kept here.")}
          action={
            <Button asChild variant="outline">
              <Link href="/mock">{t.nav.mock}</Link>
            </Button>
          }
        />
      )}
    </SectionCard>
  );
}
