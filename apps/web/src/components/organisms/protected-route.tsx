"use client";
import { useEffect, type PropsWithChildren } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { useAuthStore } from "@/stores/auth";

export function ProtectedRoute({
  children,
  adminOnly = false,
}: PropsWithChildren<{ adminOnly?: boolean }>) {
  const { user } = useAuth();
  const hydrated = useAuthStore((s) => s.hydrated);
  const authChecked = useAuthStore((s) => s.authChecked);
  const sessionConfirmed = useAuthStore((s) => s.sessionConfirmed);
  const router = useRouter();

  useEffect(() => {
    if (!hydrated || !authChecked) return;
    if (!user) {
      router.replace("/auth/login");
      return;
    }
    // The stored role may be stale, so only the role the server confirmed redirects.
    if (adminOnly && sessionConfirmed && user.role !== "ADMIN") {
      router.replace("/dashboard");
    }
  }, [hydrated, authChecked, sessionConfirmed, user, adminOnly, router]);

  // Admin pages wait until the server confirms the stored session, so a stale role never shows them.

  if (
    !hydrated ||
    !authChecked ||
    !user ||
    (adminOnly && (user.role !== "ADMIN" || !sessionConfirmed))
  ) {
    return null;
  }
  return <>{children}</>;
}
