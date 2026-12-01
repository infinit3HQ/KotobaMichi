"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/atoms/tabs";
import { useLocale } from "@/components/organisms/locale-provider";
import { MockHistoryCard, QuizAttemptsCard } from "./results-cards";

export function DashboardResults() {
  const { t } = useLocale();
  return (
    <Tabs defaultValue="mock" className="gap-4">
      <TabsList aria-label={t.dashboard.results} className="h-11 w-full sm:w-fit">
        <TabsTrigger value="mock" className="px-3">
          {t.nav.mock}
        </TabsTrigger>
        <TabsTrigger value="quizzes" className="px-3">
          {t.nav.quizzes}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="mock">
        <MockHistoryCard />
      </TabsContent>
      <TabsContent value="quizzes">
        <QuizAttemptsCard />
      </TabsContent>
    </Tabs>
  );
}
