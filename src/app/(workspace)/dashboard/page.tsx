import { requirePageUser } from '@/core/lib/server-auth';
import { FEATURE_FLAGS, isFeatureEnabled, type FeatureFlagKey } from '@/core/saas';
import { formatCurrency } from '@/core/utils';

const METRICS = [
  { label: 'Active accounts', value: '1,234', delta: '+12.0%' },
  { label: 'Monthly recurring', value: formatCurrency(12345), delta: '+8.4%' },
  { label: 'Paid workspaces', value: '456', delta: '+5.1%' },
  { label: 'Monthly churn', value: '2.4%', delta: '-1.0%' },
] as const;

export default async function DashboardPage() {
  const user = await requirePageUser('admin', 'user');
  const canViewAdvancedAnalytics = isFeatureEnabled('ADVANCED_ANALYTICS', user);
  const flagKeys = Object.keys(FEATURE_FLAGS) as FeatureFlagKey[];

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 md:px-10 space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Server-rendered operational summary and feature gate evaluation.
        </p>
      </header>

      <section
        aria-label="Key metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 rounded-lg border border-border bg-card divide-y sm:divide-y-0 sm:divide-x divide-border"
      >
        {METRICS.map((metric) => {
          const isPositive = metric.delta.startsWith('+');
          return (
            <div key={metric.label} className="p-5 space-y-1.5">
              <p className="text-xs text-muted-foreground">{metric.label}</p>
              <p className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {metric.value}
              </p>
              <p
                className={`text-xs font-mono tabular-nums ${
                  isPositive ? 'text-primary' : 'text-destructive'
                }`}
              >
                {metric.delta} vs prior 30d
              </p>
            </div>
          );
        })}
      </section>

      {canViewAdvancedAnalytics ? (
        <section className="rounded-lg border border-border bg-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="text-sm font-medium text-foreground">
                Feature Flag Evaluation (Admin Boundary)
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Evaluated on the server for {user.email}; never serialized to non-admin clients.
              </p>
            </div>
            <span className="text-xs font-mono text-primary">server-gated</span>
          </div>
          <div className="divide-y divide-border">
            {flagKeys.map((key) => {
              const enabled = isFeatureEnabled(key, user);
              return (
                <div
                  key={key}
                  className="px-5 py-3 flex items-center justify-between text-sm"
                >
                  <span className="font-mono text-xs text-foreground">{key}</span>
                  <span
                    className={`text-xs font-mono ${
                      enabled ? 'text-primary' : 'text-muted-foreground'
                    }`}
                  >
                    {enabled ? 'enabled' : 'disabled'}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="rounded-lg border border-border bg-surface-subtle px-5 py-4 text-sm text-muted-foreground">
          Restricted analytics are withheld at the Server Component boundary. Sign in as{' '}
          <span className="font-mono text-foreground">admin@example.com</span> to inspect
          admin-only feature evaluations.
        </section>
      )}
    </div>
  );
}
