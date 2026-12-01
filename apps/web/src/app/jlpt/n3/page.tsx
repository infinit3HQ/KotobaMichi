import { LocalizedText } from "@/components/organisms/locale-provider";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/atoms/button";
import { PageHeader } from "@/components/molecules/page-header";
import { MOCK_EXAMS } from "@/lib/mock-exam-data";
import { examLabel } from "@/lib/exam-plan";

const title = "JLPT N3 mock exams and practice";
const description = "Choose a timed N3 paper to practise vocabulary, grammar, reading and listening. You can take a full paper or work through one section.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: "/jlpt/n3" },
  openGraph: { title, description, url: "/jlpt/n3", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title, description, images: ["/twitter-image"] },
};

export default function N3Page() {
  const latest = MOCK_EXAMS.filter((exam) => exam.level === "N3")
    .sort((a, b) => b.session.localeCompare(a.session)).slice(0, 3);
  return (
    <article className="space-y-8">
      <PageHeader eyebrow="日本語能力試験 · N3" title={<LocalizedText message={title} />} description={<LocalizedText message={description} />} />
      <section className="space-y-3">
        <h2 className="text-xl font-semibold"><LocalizedText message="Recent N3 papers" /></h2>
        <p><LocalizedText message="Choose strict mode for a continuous timer, or practice mode to pause and replay the listening track." /></p>
        <ul className="divide-y border-y">
          {latest.map((exam) => (
            <li key={exam.id}>
              <Link href={`/mock/${exam.id}`} className="flex flex-wrap items-baseline justify-between gap-2 py-4 hover:underline">
                <span className="font-semibold text-primary">{examLabel(exam.id)} <LocalizedText message="mock exam" /></span>
                <span className="text-sm text-muted-foreground">{exam.sections.length} <LocalizedText message="sections ·" /> {exam.sections.reduce((sum, section) => sum + section.minutes, 0)} <LocalizedText message="minutes" /></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <div className="flex flex-wrap gap-3">
        <Button asChild><Link href="/mock?level=N3"><LocalizedText message="Browse all N3 papers" /></Link></Button>
        <Button variant="outline" asChild><Link href="/practice?level=N3&mode=reading"><LocalizedText message="Practise N3 reading" /></Link></Button>
      </div>
    </article>
  );
}
