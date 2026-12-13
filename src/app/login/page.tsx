import { redirect } from 'next/navigation';
import { getServerUser } from '@/core/lib/server-auth';
import { AuthScreen } from '@/features/auth/components/auth-screen';

function sanitizeRedirectPath(nextPath?: string): string | undefined {
  if (!nextPath) return undefined;
  if (!nextPath.startsWith('/') || nextPath.startsWith('//')) return undefined;
  return nextPath;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [user, params] = await Promise.all([getServerUser(), searchParams]);
  const safeNext = sanitizeRedirectPath(params.next);

  if (user) {
    redirect(safeNext ?? '/dashboard');
  }

  return <AuthScreen nextPath={safeNext} />;
}
