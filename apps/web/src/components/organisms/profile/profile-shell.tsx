"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/molecules/page-header";
import { useLocale } from "@/components/organisms/locale-provider";

export function ProfileShell({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  const router = useRouter();

  useEffect(() => {
    // Reminder emails sent before Goals had its own route still use this fragment.
    const openLegacyGoal = () => {
      if (window.location.hash === "#goal") router.replace("/dashboard/goals");
    };
    openLegacyGoal();
    window.addEventListener("hashchange", openLegacyGoal);
    return () => window.removeEventListener("hashchange", openLegacyGoal);
  }, [router]);

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader title={t.nav.profile} />
      {children}
    </div>
  );
}
