import type { Metadata } from "next";
import { GoalSettingsCard } from "@/components/organisms/goal/goal-settings-card";

export const metadata: Metadata = { title: "Study goals" };

export default function ProfileGoalsPage() {
  return <GoalSettingsCard />;
}
