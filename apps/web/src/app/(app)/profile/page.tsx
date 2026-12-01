import { AccountCard } from "@/components/organisms/profile/account-card";
import { ChangePasswordCard } from "@/components/organisms/profile/change-password-card";

export default function ProfilePage() {
  return (
    <div className="grid items-start gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6">
      <AccountCard />
      <ChangePasswordCard />
    </div>
  );
}
