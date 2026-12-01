"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ChartNoAxesColumnIncreasing, ClipboardList, Flag } from "lucide-react";
import { useLocale } from "@/components/organisms/locale-provider";
import { cn } from "@/lib/utils";

const sections = [
  { label: "today", href: "/dashboard", icon: CalendarDays },
  { label: "progress", href: "/dashboard/progress", icon: ChartNoAxesColumnIncreasing },
  { label: "results", href: "/dashboard/results", icon: ClipboardList },
  { label: "goals", href: "/dashboard/goals", icon: Flag },
] as const;

export function DashboardShell({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  const pathname = usePathname().replace(/\/$/, "");

  return (
    <div className="mx-auto max-w-5xl space-y-5 sm:space-y-7">
      <header className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t.nav.dashboard}</h1>
        <nav aria-label={t.nav.dashboard} className="grid grid-cols-4 gap-1 border-b border-border sm:flex">
          {sections.map(({ label, href, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-12 min-w-0 items-center justify-center gap-2 border-b-2 px-1 text-center text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-4",
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon aria-hidden className="hidden size-4 shrink-0 sm:block" />
                {t.dashboard[label]}
              </Link>
            );
          })}
        </nav>
      </header>
      {children}
    </div>
  );
}
