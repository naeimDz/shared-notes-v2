import { requirePageUser } from '@/core/lib/server-auth';
import { getRecentAuditEvents } from '@/core/saas';
import { formatDate } from '@/core/utils';

export default async function AdminPage() {
  const [user, auditEvents] = await Promise.all([
    requirePageUser('admin'),
    getRecentAuditEvents(15),
  ]);

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 md:px-10 space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
          <p className="text-sm text-muted-foreground">
            Server-enforced administrative surface and audit event log.
          </p>
        </div>
        <span className="text-xs font-mono text-primary border border-border bg-surface-subtle rounded-md px-2.5 py-1">
          verified role: {user.role}
        </span>
      </header>

      <section
        aria-label="Active infrastructure bindings"
        className="grid grid-cols-1 md:grid-cols-3 rounded-lg border border-border bg-card divide-y md:divide-y-0 md:divide-x divide-border"
      >
        <div className="p-5 space-y-1">
          <p className="text-xs font-mono text-muted-foreground">Identity adapter</p>
          <p className="text-sm font-medium text-foreground">FirebaseAuthAdapter</p>
          <p className="text-xs text-muted-foreground">Identity Toolkit + HMAC HttpOnly</p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-mono text-muted-foreground">Audit sink</p>
          <p className="text-sm font-medium text-foreground tabular-nums">
            {auditEvents.length} recent events
          </p>
          <p className="text-xs text-muted-foreground">Process-local ring buffer</p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-mono text-muted-foreground">Enforcement</p>
          <p className="text-sm font-medium text-foreground">Proxy + RSC + Action</p>
          <p className="text-xs text-muted-foreground">Independent boundary checks</p>
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border">
          <h2 className="text-sm font-medium text-foreground">Audit event ledger</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Events emitted by authentication and settings Server Actions.
          </p>
        </div>
        {auditEvents.length === 0 ? (
          <div className="px-5 py-8 text-sm text-muted-foreground">
            No events recorded yet in this server process. Sign in or update profile settings to
            emit structured audit records.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {auditEvents.map((event) => (
              <div
                key={event.id}
                className="px-5 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
              >
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {formatDate(event.timestamp, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
                <span className="font-mono text-xs font-medium text-foreground">
                  {event.action}
                </span>
                {event.actorEmail && (
                  <span className="text-xs text-muted-foreground">{event.actorEmail}</span>
                )}
                <span className="ml-auto text-xs font-mono text-muted-foreground">
                  {event.resource ?? 'system'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
