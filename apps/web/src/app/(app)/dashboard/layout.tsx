import type { Metadata } from "next";
import { DashboardShell } from "@/components/organisms/dashboard/dashboard-shell";
import { ProtectedRoute } from "@/components/organisms/protected-route";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Your daily study plan, progress, results and exam goals.",
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <DashboardShell>{children}</DashboardShell>
    </ProtectedRoute>
  );
}
