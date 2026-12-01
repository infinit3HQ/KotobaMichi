import type { Metadata } from "next";
import { DashboardProgress } from "@/components/organisms/dashboard/dashboard-progress";

export const metadata: Metadata = { title: "Study progress" };

export default function DashboardProgressPage() {
  return <DashboardProgress />;
}
