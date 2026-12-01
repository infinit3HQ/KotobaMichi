"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ChartNoAxesColumnIncreasing, ClipboardList, Flag } from "lucide-react";
import { PageHeader } from "@/components/molecules/page-header";
import { useLocale } from "@/components/organisms/locale-provider";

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
    <div className="space-y-6 sm:space-y-8">
      <PageHeader title={t.nav.dashboard} />
      <div className="space-y-4 sm:space-y-6">
        <nav aria-label={t.nav.dashboard} className="segment-track w-full sm:w-fit">
          {sections.map(({ label, href, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className="segment-option"
              >
                <Icon aria-hidden className="hidden size-4 shrink-0 sm:block" />
                {t.dashboard[label]}
              </Link>
            );
          })}
        </nav>
        {children}
      </div>
    </div>
  );
}
