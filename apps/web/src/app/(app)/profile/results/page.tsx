import { permanentRedirect } from "next/navigation";

export default function LegacyProfileResultsPage() {
  permanentRedirect("/dashboard/results");
}
