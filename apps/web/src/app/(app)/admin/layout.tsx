import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin",
  description: "Manage vocabulary, public quizzes and CSV imports.",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
