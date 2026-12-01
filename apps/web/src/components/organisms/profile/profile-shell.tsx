"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChartNoAxesColumnIncreasing, ChevronRight, ClipboardList, Flag, UserRound } from "lucide-react";
import { PageHeader } from "@/components/molecules/page-header";
import { useLocale } from "@/components/organisms/locale-provider";
import { cn } from "@/lib/utils";

const sections = [
  { label: "progress", href: "/profile", icon: ChartNoAxesColumnIncreasing },
  { label: "goals", href: "/profile/goals", icon: Flag },
  { label: "results", href: "/profile/results", icon: ClipboardList },
  { label: "account", href: "/profile/account", icon: UserRound },
] as const;

export function ProfileShell({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  const pathname = usePathname().replace(/\/$/, "");
  const router = useRouter();

  useEffect(() => {
    if (pathname !== "/profile") return;

    // Reminder emails sent before the redesign still point to this fragment.
    const openLegacyGoal = () => {
      if (window.location.hash === "#goal") router.replace("/profile/goals");
    };
    openLegacyGoal();
    window.addEventListener("hashchange", openLegacyGoal);
    return () => window.removeEventListener("hashchange", openLegacyGoal);
  }, [pathname, router]);

  return (
    <div className="mx-auto max-w-5xl space-y-5 sm:space-y-7">
      <PageHeader title={t.nav.profile} className="pb-4 sm:pb-5" />
      <div className="grid items-start gap-5 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-8">
        <nav aria-label={t.nav.profile} className="grid grid-cols-4 gap-1 rounded-xl border bg-card p-1 lg:grid-cols-1">
          {sections.map(({ label, href, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-center text-[0.8125rem] leading-tight font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring sm:text-sm lg:flex-row lg:justify-start lg:gap-2.5 lg:px-3 lg:text-left",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon aria-hidden className="size-4 shrink-0" />
                <span className="min-w-0">{t.profile[label]}</span>
                {active ? <ChevronRight aria-hidden className="ml-auto hidden size-3.5 lg:block" /> : null}
              </Link>
            );
          })}
        </nav>
        <div className="min-w-0 space-y-4 sm:space-y-6">{children}</div>
      </div>
    </div>
  );
}
