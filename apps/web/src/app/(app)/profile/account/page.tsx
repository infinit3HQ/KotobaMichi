import { permanentRedirect } from "next/navigation";

export default function LegacyProfileAccountPage() {
  permanentRedirect("/profile");
}
