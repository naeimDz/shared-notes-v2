'use client';

import React, { useTransition } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import type { User, UserRole } from '@/core/types/auth';
import { signOutAction } from '@/features/auth/actions';
import { cn } from '@/lib/utils';

export function Sidebar({ user }: { user: Pick<User, 'id' | 'name' | 'role'> | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isOpen, setIsOpen] = React.useState(false);

  const navItems: ReadonlyArray<{
    name: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    roles: readonly UserRole[];
  }> = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, roles: ['admin', 'user'] },
    { name: 'Smart Search', href: '/smartsearch', icon: Search, roles: ['admin', 'user'] },
    ...(user
      ? [
          {
            name: 'Public Notebook',
            href: `/user/${user.id}`,
            icon: BookOpen,
            roles: ['admin', 'user'] as readonly UserRole[],
          },
        ]
      : []),
    { name: 'Admin', href: '/admin', icon: ShieldCheck, roles: ['admin'] },
    { name: 'Profile', href: '/profile', icon: UserIcon, roles: ['admin', 'user'] },
    { name: 'Settings', href: '/settings', icon: Settings, roles: ['admin', 'user'] },
  ];

  const userRole: UserRole = user?.role ?? 'guest';
  const filteredItems = navItems.filter((item) => item.roles.includes(userRole));
  const initial = (user?.name?.trim()[0] ?? 'U').toUpperCase();

  const handleSignOut = () => {
    startTransition(async () => {
      await signOutAction();
      router.push('/login');
      router.refresh();
    });
  };

  return (
    <>
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between h-12 px-4 bg-surface-subtle border-b border-border">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open navigation menu"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(true)}
        >
          <Menu className="w-5 h-5" />
        </Button>
        <Link href="/" className="text-sm font-semibold tracking-tight text-foreground">
          shared-notes
        </Link>
        <span className="w-9" aria-hidden="true" />
      </header>

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-60 bg-surface-subtle border-r border-border transform transition-transform duration-150 ease-out md:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="h-full flex flex-col p-4">
          <div className="mb-8 px-2 pt-1 pb-4 border-b border-border flex items-start justify-between gap-2">
            <div>
              <Link
                href="/"
                onClick={() => setIsOpen(false)}
                className="block text-sm font-semibold tracking-tight text-foreground"
              >
                shared-notes
              </Link>
              <span className="block text-xs text-muted-foreground mt-0.5">
                Knowledge garden
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close navigation menu"
              className="md:hidden -mr-1 -mt-1 h-8 w-8"
              onClick={() => setIsOpen(false)}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          <nav aria-label="Primary" className="flex-1 space-y-1">
            {filteredItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors duration-150',
                    isActive
                      ? 'bg-primary text-primary-foreground font-medium'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>

          {user && (
            <div className="mt-auto pt-4 border-t border-border space-y-3">
              <div className="flex items-center gap-2.5 px-2">
                <Avatar className="w-8 h-8 border border-border">
                  <AvatarFallback className="text-xs font-medium bg-background text-foreground">
                    {initial}
                  </AvatarFallback>
                </Avatar>
                <div className="flex flex-col overflow-hidden">
                  <span className="text-sm font-medium leading-tight truncate text-foreground">
                    {user.name}
                  </span>
                  <span className="text-xs text-muted-foreground truncate">{user.role}</span>
                </div>
              </div>
              <Button
                variant="ghost"
                disabled={isPending}
                className="w-full justify-start gap-2.5 px-2.5 text-sm text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={handleSignOut}
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{isPending ? 'Signing out...' : 'Sign out'}</span>
              </Button>
            </div>
          )}
        </div>
      </aside>

      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
