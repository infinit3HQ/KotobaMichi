"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/atoms/tabs";
import { PageHeader } from "@/components/molecules/page-header";
import { CsvImportManager } from "@/components/organisms/admin/csv-import-manager";
import { QuizzesManager } from "@/components/organisms/admin/quizzes-manager";
import { WordsManager } from "@/components/organisms/admin/words-manager";
import { useLocale } from "@/components/organisms/locale-provider";
import { ProtectedRoute } from "@/components/organisms/protected-route";

export default function AdminPage() {
  const { ui, t } = useLocale();
  return (
    <ProtectedRoute adminOnly>
      <div className="space-y-6 sm:space-y-8">
        <PageHeader eyebrow="管理" title={t.nav.admin} description={ui("Manage vocabulary, public quizzes and CSV imports.")} />
        <Tabs defaultValue="words" className="gap-4">
          <TabsList aria-label={t.nav.admin}>
            <TabsTrigger value="words">{ui("Words")}</TabsTrigger>
            <TabsTrigger value="quizzes">{ui("Quizzes")}</TabsTrigger>
            <TabsTrigger value="import">{ui("CSV import")}</TabsTrigger>
          </TabsList>
          <TabsContent value="words" className="min-w-0">
            <WordsManager />
          </TabsContent>
          <TabsContent value="quizzes" className="min-w-0">
            <QuizzesManager />
          </TabsContent>
          <TabsContent value="import" className="min-w-0">
            <CsvImportManager />
          </TabsContent>
        </Tabs>
      </div>
    </ProtectedRoute>
  );
}
