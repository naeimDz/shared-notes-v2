import React from 'react';
import type { User } from '@/core/types/auth';
import { Sidebar } from './sidebar';

export interface MainLayoutProps {
  children: React.ReactNode;
  user: Pick<User, 'id' | 'name' | 'role'> | null;
}

export function MainLayout({ children, user }: MainLayoutProps) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar user={user} />
      <main className="md:ml-60 min-h-screen">{children}</main>
    </div>
  );
}
