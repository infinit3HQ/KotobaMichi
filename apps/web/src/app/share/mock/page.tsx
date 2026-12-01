import { LocalizedText } from "@/components/organisms/locale-provider";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card, CardContent } from "@/components/atoms/card";
import { PageHeader } from "@/components/molecules/page-header";
import { parseShareCard } from "@/lib/share-card";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const SHARE_KEYS = ["exam", "t", "m", "p", "s"] as const;

/** The share image for these params. The image route validates them again. */
function resultQuery(params: Record<string, string | string[] | undefined>) {
  const query = new URLSearchParams();
  for (const key of SHARE_KEYS) {
    const value = params[key];
    const first = Array.isArray(value) ? value[0] : value;
    if (first) query.set(key, first);
  }
  return query.toString();
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const card = parseShareCard(params);
  if (!card) return { title: "Mock exam result", robots: { index: false } };
  const title = `${card.total}/${card.max} on the ${card.label} JLPT mock`;
  const query = resultQuery(params);
  const image = `/api/og/mock?${query}`;
  const url = `/share/mock?${query}`;
  return {
    title,
    description: "Real past JLPT papers with timed sections, free on KotobaMichi.",
    robots: { index: false },
    alternates: { canonical: url },
    openGraph: { title, url, images: [{ url: image, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

/** The page a shared mock result opens: the score, and a way in for the friend who tapped it. */
export default async function SharedMockResult({ searchParams }: Props) {
  const card = parseShareCard(await searchParams);
  if (!card) notFound();
  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title={<LocalizedText message="JLPT mock result · {0}" values={[card.label]} />}
        description={<LocalizedText message="Free JLPT mock exams from N3 to N1, timed like the real exam." />}
        actions={
          <Button asChild>
            <Link href="/mock"><LocalizedText message="Try a mock exam" /><ArrowRight />
            </Link>
          </Button>
        }
      />
      <Card className="gap-0 py-0">
        <CardContent className="space-y-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-mono text-5xl font-semibold tabular-nums tracking-tight">{card.total}</span>
            <span className="text-xl text-muted-foreground">/{card.max}</span>
            <Badge variant={card.passes ? "secondary" : "outline"} className={card.passes ? "text-chart-3" : ""}>
              {card.passes ? <LocalizedText message="Pass line reached" /> : <LocalizedText message="Still climbing" />}
            </Badge>
          </div>
          {card.sections.length > 0 ? (
            <ul className="grid gap-2 sm:auto-cols-fr sm:grid-flow-col">
              {card.sections.map((section) => (
                <li key={section.name} className="rounded-lg border border-border px-3 py-2">
                  <p className="font-mono text-lg font-semibold tabular-nums">{section.points}</p>
                  <p className="text-xs text-muted-foreground"><LocalizedText message={section.name} /></p>
                </li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
