import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { requirePageUser } from '@/core/lib/server-auth';

export default async function ProfilePage() {
  const user = await requirePageUser('admin', 'user');
  const initial = (user.name.trim()[0] ?? 'U').toUpperCase();

  return (
    <div className="max-w-2xl mx-auto px-6 py-10 md:px-10 space-y-8">
      <header className="flex items-center gap-4 border-b border-border pb-6">
        <Avatar className="w-14 h-14 border border-border">
          <AvatarFallback className="text-lg font-semibold bg-surface-subtle text-foreground">
            {initial}
          </AvatarFallback>
        </Avatar>
        <div className="space-y-0.5">
          <h1 className="text-2xl font-semibold tracking-tight">{user.name}</h1>
          <p className="text-sm text-muted-foreground">{user.email}</p>
        </div>
      </header>

      <section aria-labelledby="claims-heading" className="space-y-3">
        <h2 id="claims-heading" className="text-sm font-medium text-foreground">
          Verified session claims
        </h2>
        <dl className="rounded-lg border border-border bg-card divide-y divide-border text-sm">
          <div className="px-4 py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
            <dt className="text-muted-foreground">Subject ID</dt>
            <dd className="font-mono text-xs text-foreground break-all">{user.id}</dd>
          </div>
          <div className="px-4 py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
            <dt className="text-muted-foreground">Role</dt>
            <dd className="font-mono text-xs text-primary">{user.role}</dd>
          </div>
          <div className="px-4 py-3 flex flex-col sm:flex-row sm:justify-between gap-1">
            <dt className="text-muted-foreground">Transport</dt>
            <dd className="font-mono text-xs text-foreground">HMAC-SHA256 HttpOnly cookie</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
