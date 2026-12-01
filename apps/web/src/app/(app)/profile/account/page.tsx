import type { Metadata } from "next";
import { ChangePasswordCard } from "@/components/organisms/profile/change-password-card";
import { AccountCard } from "@/components/organisms/profile/profile-cards";

export const metadata: Metadata = { title: "Account settings" };

export default function ProfileAccountPage() {
  return (
    <>
      <AccountCard />
      <ChangePasswordCard />
    </>
  );
}
