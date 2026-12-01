import type { Metadata } from "next";
import { ProfileResults } from "@/components/organisms/profile/profile-results";

export const metadata: Metadata = { title: "Study results" };

export default function ProfileResultsPage() {
  return <ProfileResults />;
}
