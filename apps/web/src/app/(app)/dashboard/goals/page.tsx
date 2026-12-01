import type { Metadata } from "next";
import { DashboardGoals } from "@/components/organisms/dashboard/dashboard-goals";

export const metadata: Metadata = { title: "Study goals" };

export default function DashboardGoalsPage() {
  return <DashboardGoals />;
}
