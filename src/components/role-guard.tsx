import React from 'react';
import { getServerUser } from '@/core/lib/server-auth';
import type { UserRole } from '@/core/types/auth';

interface RoleGuardProps {
  children: React.ReactNode;
  allowedRoles: readonly UserRole[];
  fallback?: React.ReactNode;
}

/**
 * Server Component RBAC boundary.
 * Evaluates the verified session on the server (deduplicated via React.cache())
 * so unauthorized markup is never serialized into the RSC payload.
 */
export async function RoleGuard({
  children,
  allowedRoles,
  fallback = null,
}: RoleGuardProps) {
  const user = await getServerUser();

  if (!user || !allowedRoles.includes(user.role)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
