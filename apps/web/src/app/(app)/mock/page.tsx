import { LocalizedText } from "@/components/organisms/locale-provider";
import { Suspense } from "react";
import type { Metadata } from "next";
import { Skeleton } from "@/components/atoms/skeleton";
import { PageHeader } from "@/components/molecules/page-header";
import { MockExamCatalog } from "@/components/organisms/mock-exam-catalog";
import { MOCK_EXAMS, mockExamSummaries } from "@/lib/mock-exam-data";

const descriptionTemplate =
  `Choose from {0} free JLPT mock exams for N3, N2 and N1. Strict mode keeps the clock running. Practice mode lets you pause the timer and replay the listening audio.`;

const DESCRIPTION = descriptionTemplate.replace("{0}", String(MOCK_EXAMS.length));

export const metadata: Metadata = {
  title: "JLPT Mock Exams – Free N3, N2 and N1 Practice Tests",
  description: DESCRIPTION,
  alternates: { canonical: "/mock" },
  openGraph: {
    title: "JLPT Mock Exams – Free N3, N2 and N1 Practice Tests | KotobaMichi",
    description: DESCRIPTION,
    url: "/mock",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "JLPT Mock Exams – Free N3, N2 and N1 Practice Tests | KotobaMichi",
    description: DESCRIPTION,
  },
};

function CatalogFallback() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-9 w-full max-w-md" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

export default function MockExamIndexPage() {
  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        eyebrow="模擬試験"
        title={<LocalizedText message="JLPT mock exams" />}
        description={<LocalizedText message={descriptionTemplate} values={[MOCK_EXAMS.length]} />}
      />
      <Suspense fallback={<CatalogFallback />}>
        <MockExamCatalog exams={mockExamSummaries()} />
      </Suspense>
    </div>
  );
}
