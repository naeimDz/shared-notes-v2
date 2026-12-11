import React from 'react';
import { MainLayout } from '@/components/layout/main-layout';
import { requirePageUser } from '@/core/lib/server-auth';

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageUser('admin', 'user');

  return <MainLayout user={{ name: user.name, role: user.role }}>{children}</MainLayout>;
}
