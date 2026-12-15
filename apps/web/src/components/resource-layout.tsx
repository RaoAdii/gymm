'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

const navigationItems = [
  { href: '/dashboard', label: 'Dashboard', key: 'dashboard' },
  { href: '/members', label: 'Members', key: 'members' },
  { href: '/services', label: 'Services', key: 'services' },
  { href: '/plans', label: 'Plans', key: 'plans' },
  { href: '/manage/subscriptions', label: 'Subscriptions', key: 'subscriptions' },
  { href: '/manage/invoices', label: 'Invoices', key: 'invoices' },
  { href: '/manage/enquiries', label: 'Enquiries', key: 'enquiries' },
  { href: '/manage/follow-ups', label: 'Follow-ups', key: 'follow-ups' },
  { href: '/manage/expenses', label: 'Expenses', key: 'expenses' },
  { href: '/manage/attendance', label: 'Attendance', key: 'attendance' },
  { href: '/manage/staff-attendance', label: 'Staff attendance', key: 'staff-attendance' },
  { href: '/manage/staff-leaves', label: 'Staff leave', key: 'staff-leaves' },
  { href: '/manage/staff-activities', label: 'Staff activity', key: 'staff-activities' },
  {
    href: '/manage/communication-templates',
    label: 'Message templates',
    key: 'communication-templates',
  },
  {
    href: '/manage/communication-deliveries',
    label: 'Message deliveries',
    key: 'communication-deliveries',
  },
  { href: '/manage/users', label: 'Staff accounts', key: 'users' },
  { href: '/manage/roles', label: 'Roles', key: 'roles' },
  { href: '/manage/permissions', label: 'Permissions', key: 'permissions' },
  { href: '/manage/settings', label: 'Settings', key: 'settings' },
] as const;

export function useRequireAuth() {
  const router = useRouter();
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem('access_token')) {
      router.replace('/login');
      return;
    }

    setAuthenticated(true);
  }, [router]);

  return authenticated;
}

export function ResourceNavigation({ active }: { active: string }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Resource navigation" className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-6">
        {navigationItems.map(item => {
          const selected = item.key === active || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              aria-current={selected ? 'page' : undefined}
              className={`border-b-2 px-3 py-4 text-sm font-medium transition ${
                selected
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
              }`}
              href={item.href}
              key={item.key}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function ResourceLayout({ active, children }: { active: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center px-6 py-4">
          <Link className="flex items-center gap-3" href="/dashboard">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 font-bold text-white">
              G
            </span>
            <span className="text-lg font-semibold text-slate-900">Gymm</span>
          </Link>
        </div>
      </header>
      <ResourceNavigation active={active} />
      <div className="mx-auto max-w-6xl px-6 py-8">{children}</div>
    </main>
  );
}

export function apiErrorMessage(error: unknown, fallback: string) {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { data?: { message?: unknown } } }).response;
    const message = response?.data?.message;

    if (typeof message === 'string') return message;
    if (Array.isArray(message)) return message.filter(item => typeof item === 'string').join(', ');
  }

  return fallback;
}

export const inputClassName =
  'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100';
export const labelClassName = 'block text-sm font-medium text-slate-700';
export const primaryButtonClassName =
  'inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60';
