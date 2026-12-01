"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Layers, LogIn, Plus } from "lucide-react";
import { api } from "@/lib/api";
import type { QuizSummary } from "@/types/api";
import { Button } from "@/components/atoms/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/atoms/tabs";
import { EmptyState } from "@/components/molecules/empty-state";
import { PageHeader } from "@/components/molecules/page-header";
import { useLocale } from "@/components/organisms/locale-provider";
import { QuizCardGrid, QuizCardGridSkeleton } from "@/components/organisms/quizzes/quiz-card";
import { QueryError } from "@/components/organisms/quizzes/query-error";
import { useAuth } from "@/hooks/use-auth";
import { useAuthStore } from "@/stores/auth";

export default function QuizListPage() {
  const { t } = useLocale();
  const { user } = useAuth();
  const authChecked = useAuthStore((state) => state.authChecked);
  const router = useRouter();
  const params = useSearchParams();
  const view = params.get("view") === "mine" ? "mine" : "community";

  const publicQuery = useQuery({
    queryKey: ["quizzes", "public"],
    queryFn: async () => (await api.get<QuizSummary[]>("/quizzes")).data,
    enabled: view === "community",
  });
  const mineQuery = useQuery({
    queryKey: ["quizzes", "mine"],
    queryFn: async () => (await api.get<QuizSummary[]>("/quizzes/my-quizzes")).data,
    enabled: !!user && view === "mine",
  });

  const headerAction = !authChecked ? null : user ? (
    <Button asChild>
      <Link href="/quizzes/create">
        <Plus />
        {t.quizzes.create}
      </Link>
    </Button>
  ) : (
    <Button asChild variant="outline">
      <Link href="/auth/login">{t.quizzes.loginToCreate}</Link>
    </Button>
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        eyebrow={t.quizzes.kicker}
        title={t.quizzes.title}
        description={t.quizzes.desc}
        actions={headerAction}
      />

      <Tabs
        value={view}
        activationMode="manual"
        onValueChange={(next) => {
          const query = new URLSearchParams(params);
          if (next === "mine") query.set("view", "mine");
          else query.delete("view");
          router.push(query.size ? `/quizzes?${query}` : "/quizzes", { scroll: false });
        }}
        className="gap-4"
      >
        <TabsList aria-label={t.quizzes.title} className="h-auto min-h-11 w-full sm:w-fit">
          <TabsTrigger value="community" className="min-h-9 px-3 whitespace-normal">
            {t.quizzes.community}
          </TabsTrigger>
          <TabsTrigger value="mine" className="min-h-9 px-3 whitespace-normal">
            {t.quizzes.mine}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="community" className="space-y-4">
          {publicQuery.data?.length ? (
            <p className="text-sm text-muted-foreground">{t.quizzes.available(publicQuery.data.length)}</p>
          ) : null}
          {publicQuery.isLoading ? (
            <QuizCardGridSkeleton count={3} />
          ) : publicQuery.isError ? (
            <QueryError
              title={t.quizzes.loadError}
              description={t.quizzes.loadErrorBody}
              onRetry={() => publicQuery.refetch()}
              retryLabel={t.quizzes.retry}
            />
          ) : publicQuery.data && publicQuery.data.length > 0 ? (
            <QuizCardGrid quizzes={publicQuery.data} />
          ) : (
            <EmptyState icon={Layers} title={t.quizzes.emptyPublicTitle} description={t.quizzes.emptyPublicBody} />
          )}
        </TabsContent>
        <TabsContent value="mine" className="space-y-4">
          {user && mineQuery.data?.length ? (
            <p className="text-sm text-muted-foreground">{t.quizzes.mineCount(mineQuery.data.length)}</p>
          ) : null}
          <MyQuizzes
            authChecked={authChecked}
            signedIn={!!user}
            isLoading={mineQuery.isLoading}
            isError={mineQuery.isError}
            quizzes={mineQuery.data}
            onRetry={() => mineQuery.refetch()}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function MyQuizzes({
  authChecked,
  signedIn,
  isLoading,
  isError,
  quizzes,
  onRetry,
}: {
  authChecked: boolean;
  signedIn: boolean;
  isLoading: boolean;
  isError: boolean;
  quizzes?: QuizSummary[];
  onRetry: () => void;
}) {
  const { t } = useLocale();

  if (!authChecked || (signedIn && isLoading)) return <QuizCardGridSkeleton count={2} />;

  if (!signedIn) {
    return (
      <EmptyState
        icon={LogIn}
        title={t.quizzes.signInTitle}
        description={t.quizzes.signInBody}
        action={
          <Button asChild variant="outline">
            <Link href="/auth/login">{t.quizzes.signIn}</Link>
          </Button>
        }
      />
    );
  }

  if (isError) {
    return (
      <QueryError
        title={t.quizzes.loadError}
        description={t.quizzes.loadErrorBody}
        onRetry={onRetry}
        retryLabel={t.quizzes.retry}
      />
    );
  }

  if (quizzes && quizzes.length > 0) return <QuizCardGrid quizzes={quizzes} />;

  return (
    <EmptyState
      icon={Plus}
      title={t.quizzes.emptyMineTitle}
      description={t.quizzes.emptyMineBody}
      action={
        <Button asChild>
          <Link href="/quizzes/create">
            <Plus />
            {t.quizzes.buildFirst}
          </Link>
        </Button>
      }
    />
  );
}
