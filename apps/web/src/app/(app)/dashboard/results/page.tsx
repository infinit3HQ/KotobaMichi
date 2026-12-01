import type { Metadata } from "next";
import { DashboardResults } from "@/components/organisms/dashboard/dashboard-results";

export const metadata: Metadata = { title: "Study results" };

export default function DashboardResultsPage() {
  return <DashboardResults />;
}
