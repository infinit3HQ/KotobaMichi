import type { Metadata } from "next";
import { ProfileShell } from "@/components/organisms/profile/profile-shell";
import { ProtectedRoute } from "@/components/organisms/protected-route";

export const metadata: Metadata = {
  title: "Profile",
  description: "Your study progress, goals, results and account settings.",
  robots: { index: false, follow: false },
};

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <ProfileShell>{children}</ProfileShell>
    </ProtectedRoute>
  );
}
