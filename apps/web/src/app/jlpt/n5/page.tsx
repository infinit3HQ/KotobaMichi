import { LocalizedText } from "@/components/organisms/locale-provider";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/atoms/button";
import { PageHeader } from "@/components/molecules/page-header";
import { SampleDrill } from "./sample-drill";

const title = "JLPT N5 vocabulary practice";
const description = "Try three beginner Japanese words with their kana readings, then practise N5 flashcards or browse the N5 vocabulary list.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: "/jlpt/n5" },
  openGraph: { title, description, url: "/jlpt/n5", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title, description, images: ["/twitter-image"] },
};

export default function N5Page() {
  return (
    <article className="space-y-8">
      <PageHeader eyebrow="日本語能力試験 · N5" title={<LocalizedText message={title} />} description={<LocalizedText message={description} />} />
      <SampleDrill />
      <div className="flex flex-wrap gap-3">
        <Button asChild><Link href="/practice?level=N5&mode=flashcard"><LocalizedText message="Practise N5 flashcards" /></Link></Button>
        <Button variant="outline" asChild><Link href="/words?level=N5"><LocalizedText message="Browse N5 vocabulary" /></Link></Button>
      </div>
    </article>
  );
}
