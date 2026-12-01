"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Skeleton } from "@/components/atoms/skeleton";
import { useLocale } from "@/components/organisms/locale-provider";
import { QueryError } from "@/components/organisms/quizzes/query-error";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/lib/api";
import { track } from "@/lib/analytics/posthog";
import type { UserProfile } from "@/types/api";
import { SectionCard } from "@/components/molecules/section-card";

export function AccountCard() {
  const { ui, t } = useLocale();
  const router = useRouter();
  const { logout } = useAuth();
  const query = useQuery({
    queryKey: ["users", "me"],
    queryFn: async () => (await api.get<UserProfile>("/users/me")).data,
  });

  const signOut = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // The session cookie may already be gone; signing out locally is still right.
    }
    track("logged_out", { source: "profile" });
    logout();
    toast.success(ui("Signed out"));
    router.push("/");
  };

  return (
    <SectionCard
      title={ui("Account")}
      action={
        <Button variant="outline" onClick={signOut}>
          <LogOut />
          {t.nav.signOut}
        </Button>
      }
    >
      {query.isLoading ? (
        <div className="space-y-2" aria-hidden>
          <Skeleton className="h-4 w-56 max-w-full bg-muted" />
          <Skeleton className="h-4 w-24 bg-muted" />
        </div>
      ) : query.isError || !query.data ? (
        <QueryError title={ui("Couldn't load your profile")} onRetry={() => query.refetch()} retryLabel={t.quizzes.retry} />
      ) : (
        <dl className="grid gap-3 text-sm grid-cols-[auto_minmax(0,1fr)]">
          <dt className="text-muted-foreground">{ui("Email")}</dt>
          <dd className="font-medium wrap-anywhere">{query.data.email}</dd>
          <dt className="text-muted-foreground">{ui("Role")}</dt>
          <dd>
            <Badge variant="secondary">{query.data.role === "ADMIN" ? ui("Admin") : ui("Student")}</Badge>
          </dd>
        </dl>
      )}
    </SectionCard>
  );
}
