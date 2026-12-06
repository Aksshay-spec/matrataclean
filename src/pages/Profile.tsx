//src/pages/Profile.tsx
import { ProfileForm } from "@/components/profile/ProfileForm";
import { ThemeColorCard } from "@/components/profile/ThemeColorCard";
import { useAuth } from "@/contexts/AuthContext";

export default function Profile() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <ProfileForm title="Profile" />
      {/* Dashboard theme color for the bank applied in the top bar (ADMIN only) */}
      {user?.role === "ADMIN" && <ThemeColorCard />}
    </div>
  );
}