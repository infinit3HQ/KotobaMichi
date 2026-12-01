import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Take a vocabulary quiz",
  alternates: { canonical: null },
  robots: { index: false, follow: false },
};

export default function QuizIdLayout({ children }: { children: React.ReactNode }) {
  return children;
}
