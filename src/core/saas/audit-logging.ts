export interface AuditEvent {
  id: string;
  timestamp: number;
  action: string;
  actorId?: string;
  actorEmail?: string;
  resource?: string;
  metadata?: Record<string, unknown>;
}

export interface AuditSink {
  write(event: AuditEvent): Promise<void>;
  listRecent(limit?: number): Promise<AuditEvent[]>;
}

export const AuditActions = {
  USER_LOGIN: 'user.login',
  USER_SIGNUP: 'user.signup',
  USER_LOGOUT: 'user.logout',
  PROFILE_UPDATED: 'profile.updated',
  ACCOUNT_DELETED: 'account.deleted',
  ROLE_DENIED: 'security.role_denied',
} as const;

export type AuditAction = (typeof AuditActions)[keyof typeof AuditActions];

/**
 * In-memory ring buffer sink for local dev/testing.
 * Replace with a persistent Postgres/Supabase sink in production.
 */
export class InMemoryAuditSink implements AuditSink {
  private readonly events: AuditEvent[] = [];

  constructor(private readonly maxEvents = 100) {}

  async write(event: AuditEvent): Promise<void> {
    this.events.unshift(event);
    if (this.events.length > this.maxEvents) {
      this.events.length = this.maxEvents;
    }
  }

  async listRecent(limit = 20): Promise<AuditEvent[]> {
    return this.events.slice(0, limit);
  }
}

// Keep singleton alive across Next.js dev HMR reloads
const globalForAudit = globalThis as unknown as { __auditSink?: AuditSink };
export const auditSink: AuditSink = globalForAudit.__auditSink ?? new InMemoryAuditSink();
if (process.env.NODE_ENV !== 'production') {
  globalForAudit.__auditSink = auditSink;
}

export async function recordAuditEvent(
  input: Omit<AuditEvent, 'id' | 'timestamp'>,
  sink: AuditSink = auditSink,
): Promise<AuditEvent> {
  const event: AuditEvent = {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    ...input,
  };

  await sink.write(event);
  return event;
}

export async function getRecentAuditEvents(
  limit = 20,
  sink: AuditSink = auditSink,
): Promise<AuditEvent[]> {
  return sink.listRecent(limit);
}
