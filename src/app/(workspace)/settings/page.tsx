import { requirePageUser } from '@/core/lib/server-auth';
import { DangerZone } from '@/features/settings/components/danger-zone';
import { ProfileForm } from '@/features/settings/components/profile-form';
import { ThemeSettings } from '@/features/settings/components/theme-settings';

export default async function SettingsPage() {
  const user = await requirePageUser('admin', 'user');

  return (
    <div className="max-w-2xl mx-auto px-6 py-10 md:px-10 space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Manage account identity, appearance, and active session state.
        </p>
      </header>

      <div className="space-y-6">
        <ProfileForm initialName={user.name} email={user.email} />
        <ThemeSettings />
        <DangerZone />
      </div>
    </div>
  );
}
