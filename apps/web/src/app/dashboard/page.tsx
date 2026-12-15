'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import api from '../../lib/api';

interface Profile {
  id: number;
  name: string;
  email: string;
  roles: Array<{ name: string }>;
  permissions: Array<{ name: string }>;
}

interface MembershipMetrics {
  active_members: number;
  new_signups: number;
  renewals: number;
  expired_not_renewed: number;
}

interface FinancialMetrics {
  net_revenue: number;
  collected: number;
  refunds: number;
  discounts: number;
  outstanding: number;
  expenses: number;
  profit: number;
}

export default function DashboardPage() {
  const router = useRouter();
  const profile = useQuery({
    queryKey: ['current-user'],
    queryFn: async () => (await api.get<Profile>('/v1/me')).data,
    retry: false,
  });
  const permissions = new Set(profile.data?.permissions.map(permission => permission.name) ?? []);
  const canViewAnalytics = permissions.has('view analytics');
  const membership = useQuery({
    queryKey: ['analytics', 'membership'],
    queryFn: async () =>
      (await api.get<{ data: { metrics: MembershipMetrics } }>('/v1/analytics/membership')).data
        .data.metrics,
    enabled: canViewAnalytics,
    retry: false,
  });
  const canViewFinancials =
    canViewAnalytics && permissions.has('view invoices') && permissions.has('view expenses');
  const financial = useQuery({
    queryKey: ['analytics', 'financial'],
    queryFn: async () =>
      (await api.get<{ data: { metrics: FinancialMetrics } }>('/v1/analytics/financial')).data.data
        .metrics,
    enabled: canViewFinancials,
    retry: false,
  });

  useEffect(() => {
    if (!localStorage.getItem('access_token')) {
      router.replace('/login');
    }
  }, [router]);

  async function handleLogout() {
    try {
      await api.post('/v1/auth/logout');
    } catch {
      console.error('Could not revoke the server refresh token during logout.');
    } finally {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      router.replace('/login');
    }
  }

  if (profile.isPending) {
    return <main className="p-8 text-sm text-slate-500">Loading your workspace…</main>;
  }

  if (profile.isError) {
    return (
      <main className="p-8">
        <p className="text-sm text-red-700">Could not load your profile. Please sign in again.</p>
        <button className="mt-4 text-sm font-medium text-blue-700" onClick={handleLogout}>
          Return to sign in
        </button>
      </main>
    );
  }

  const user = profile.data;

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 font-bold text-white">
              G
            </div>
            <span className="text-lg font-semibold text-slate-900">Gymm</span>
          </div>
          <button
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            onClick={handleLogout}
          >
            Sign out
          </button>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-6 py-12">
        <p className="text-sm font-medium text-blue-700">Workspace</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Welcome, {user.name}
        </h1>
        <p className="mt-2 text-slate-600">You are signed in to your Gymm management account.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <article className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-medium text-slate-500">Account</h2>
            <p className="mt-2 font-medium text-slate-900">{user.email}</p>
            <p className="mt-1 text-sm text-slate-500">
              {user.roles.map(role => role.name).join(', ') || 'No assigned role'}
            </p>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-medium text-slate-500">Status</h2>
            <p className="mt-2 font-medium text-emerald-700">Connected</p>
            <p className="mt-1 text-sm text-slate-500">API authentication is active.</p>
          </article>
        </div>
        <section aria-label="Management" className="mt-10">
          <h2 className="text-xl font-semibold text-slate-900">Manage your gym</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { href: '/services', label: 'Services', permission: 'view services' },
              { href: '/plans', label: 'Plans', permission: 'view plans' },
              { href: '/members', label: 'Members', permission: 'view members' },
              {
                href: '/manage/subscriptions',
                label: 'Subscriptions',
                permission: 'view subscriptions',
              },
              { href: '/manage/invoices', label: 'Invoices', permission: 'view invoices' },
              { href: '/manage/enquiries', label: 'Enquiries', permission: 'view enquiries' },
              { href: '/manage/follow-ups', label: 'Follow-ups', permission: 'view follow-ups' },
              { href: '/manage/expenses', label: 'Expenses', permission: 'view expenses' },
              { href: '/manage/attendance', label: 'Attendance', permission: 'view attendances' },
              {
                href: '/manage/staff-attendance',
                label: 'Staff attendance',
                permission: 'view staff attendances',
              },
              {
                href: '/manage/staff-leaves',
                label: 'Staff leave',
                permission: 'view staff leaves',
              },
              {
                href: '/manage/staff-activities',
                label: 'Staff activity',
                permission: 'view staff activities',
              },
              {
                href: '/manage/communication-templates',
                label: 'Message templates',
                permission: 'view communication templates',
              },
              {
                href: '/manage/communication-deliveries',
                label: 'Message deliveries',
                permission: 'view communication deliveries',
              },
              { href: '/manage/users', label: 'Staff accounts', permission: 'view users' },
              { href: '/manage/roles', label: 'Roles', permission: 'view roles' },
              { href: '/manage/permissions', label: 'Permissions', permission: 'view permissions' },
              { href: '/manage/settings', label: 'Settings', permission: 'view settings' },
            ]
              .filter(item => permissions.has(item.permission))
              .map(item => (
                <Link
                  className="rounded-xl border border-slate-200 bg-white p-5 font-medium text-slate-900 transition hover:border-blue-300 hover:text-blue-700"
                  href={item.href}
                  key={item.href}
                >
                  {item.label}
                </Link>
              ))}
          </div>
        </section>
        {canViewAnalytics ? (
          <section aria-label="Analytics overview" className="mt-10">
            <h2 className="text-xl font-semibold text-slate-900">Analytics overview</h2>
            <p className="mt-1 text-sm text-slate-500">Last 7 days</p>
            {membership.isError && (
              <p className="mt-4 text-sm text-red-700" role="alert">
                Could not load membership metrics.
              </p>
            )}
            {membership.data && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <MetricCard label="Active members" value={membership.data.active_members} />
                <MetricCard label="New signups" value={membership.data.new_signups} />
                <MetricCard label="Renewals" value={membership.data.renewals} />
                <MetricCard
                  label="Expired, not renewed"
                  value={membership.data.expired_not_renewed}
                />
              </div>
            )}
            {canViewFinancials && financial.isError && (
              <p className="mt-4 text-sm text-red-700" role="alert">
                Could not load financial metrics.
              </p>
            )}
            {canViewFinancials && financial.data && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <MetricCard label="Collected" value={financial.data.collected} />
                <MetricCard label="Net revenue" value={financial.data.net_revenue} />
                <MetricCard label="Outstanding" value={financial.data.outstanding} />
                <MetricCard label="Profit" value={financial.data.profit} />
              </div>
            )}
            {!canViewFinancials && (
              <p className="mt-4 text-sm text-slate-500">
                Financial metrics require invoice and expense view permissions.
              </p>
            )}
          </section>
        ) : (
          <p className="mt-8 text-sm text-slate-500">
            Your role does not have permission to view analytics.
          </p>
        )}
      </section>
    </main>
  );
}

function MetricCard({ label, value }: { label: string; value: number }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5">
      <h3 className="text-sm font-medium text-slate-500">{label}</h3>
      <p className="mt-3 text-2xl font-semibold text-slate-900">
        {value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
      </p>
    </article>
  );
}
