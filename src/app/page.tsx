import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { MainLayout } from '@/components/layout/main-layout';
import { Button } from '@/components/ui/button';
import { getServerUser } from '@/core/lib/server-auth';
import { AuthScreen } from '@/features/auth/components/auth-screen';

const WORKSPACE_ROUTES = [
  {
    href: '/dashboard',
    label: 'Dashboard',
    access: 'admin, user',
    description: 'Server-evaluated metrics and role-gated analytics panel.',
  },
  {
    href: '/admin',
    label: 'Admin',
    access: 'admin',
    description: 'Live audit event ledger enforced at proxy and RSC boundaries.',
  },
  {
    href: '/profile',
    label: 'Profile',
    access: 'admin, user',
    description: 'Verified session claims rendered directly on the server.',
  },
  {
    href: '/settings',
    label: 'Settings',
    access: 'admin, user',
    description: 'Zod-validated profile mutations, theme state, and session reset.',
  },
] as const;

function sanitizeRedirectPath(nextPath?: string): string | undefined {
  if (!nextPath) return undefined;
  if (!nextPath.startsWith('/') || nextPath.startsWith('//')) return undefined;
  return nextPath;
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const [user, params] = await Promise.all([getServerUser(), searchParams]);
  const safeNext = sanitizeRedirectPath(params.next);

  if (!user) {
    return <AuthScreen nextPath={safeNext} />;
  }

  return (
    <MainLayout user={{ name: user.name, role: user.role }}>
      <div className="max-w-4xl mx-auto px-6 py-10 md:px-10 space-y-10">
        {params.error === 'unauthorized' && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-foreground flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              Access restricted: the <span className="font-mono">{user.role}</span> role cannot
              open that route.
            </span>
            <Link
              href="/"
              className="text-xs font-mono underline underline-offset-4 text-muted-foreground hover:text-foreground"
            >
              Dismiss
            </Link>
          </div>
        )}

        <header className="space-y-4 border-b border-border pb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
              Signed in as {user.name}
            </h1>
            <span className="inline-flex items-center rounded-md border border-border bg-surface-subtle px-2.5 py-1 text-xs font-mono text-foreground">
              role: {user.role}
            </span>
          </div>
          <p className="text-sm text-muted-foreground max-w-2xl leading-relaxed">
            Session verified from an HMAC-SHA256 HttpOnly cookie on the server. Layouts and
            route pages execute as Server Components; interactive controls stay isolated in
            client leaves.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild size="sm" className="gap-2">
              <Link href="/dashboard">
                Open dashboard <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/settings">Account settings</Link>
            </Button>
          </div>
        </header>

        <section aria-labelledby="routes-heading" className="space-y-3">
          <h2 id="routes-heading" className="text-sm font-medium text-foreground">
            Workspace routes
          </h2>
          <div className="rounded-lg border border-border bg-card divide-y divide-border">
            {WORKSPACE_ROUTES.map((route) => {
              const allowed = route.access.includes(user.role);
              return (
                <Link
                  key={route.href}
                  href={route.href}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3.5 hover:bg-surface-subtle transition-colors duration-150"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-medium text-foreground">{route.label}</span>
                      <span className="text-xs font-mono text-muted-foreground">{route.href}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{route.description}</p>
                  </div>
                  <span
                    className={`text-xs font-mono shrink-0 ${
                      allowed ? 'text-primary' : 'text-muted-foreground'
                    }`}
                  >
                    {allowed ? `allowed (${route.access})` : `restricted (${route.access})`}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </MainLayout>
  );
}
