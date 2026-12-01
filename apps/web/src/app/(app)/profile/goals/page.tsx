import { permanentRedirect } from "next/navigation";

export default function LegacyProfileGoalsPage() {
  permanentRedirect("/dashboard/goals");
}
