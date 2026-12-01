import { LearningPath } from "@/components/organisms/learning-path";
import { ProfileProgress } from "@/components/organisms/profile/profile-progress";

export default function ProfilePage() {
  return (
    <>
      <LearningPath levelGridClassName="min-[375px]:grid-cols-2" />
      <ProfileProgress />
    </>
  );
}
