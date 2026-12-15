'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import api from '../../../lib/api';
import { ResourceLayout, useRequireAuth } from '../../../components/resource-layout';

interface MemberDetail {
  id: number;
  code: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  emergencyContact: string | null;
  healthIssue: string | null;
  gender: string;
  dob: string;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pincode: string | null;
  source: string | null;
  goal: string | null;
  status: string;
  joinedAt: string;
  emailCommunicationEnabled: boolean;
  subscriptions: Array<{
    id: number;
    startDate: string;
    endDate: string;
    status: string;
    plan: { id: number; name: string } | null;
  }>;
  attendances: Array<{
    id: number;
    checkedInAt: string;
    checkedOutAt: string | null;
    durationMinutes: number | null;
  }>;
  enquiry: { id: number; name: string; status: string } | null;
}

function date(value: string | null | undefined) {
  if (!value) return '—';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

export default function MemberDetailPage() {
  const authenticated = useRequireAuth();
  const params = useParams<{ id: string }>();
  const member = useQuery({
    queryKey: ['member', params.id],
    queryFn: async () => {
      const response = await api.get<MemberDetail>(`/v1/members/${params.id}`);
      return response.data;
    },
    enabled: authenticated && Boolean(params.id),
    retry: false,
  });

  return (
    <ResourceLayout active="members">
      <div className="mx-auto max-w-5xl">
        <Link className="text-sm font-medium text-blue-700 hover:text-blue-800" href="/members">
          ← Members
        </Link>
        {member.isPending ? (
          <p aria-live="polite" className="mt-6 text-sm text-slate-500">
            Loading member…
          </p>
        ) : member.isError || !member.data ? (
          <p className="mt-6 rounded-lg bg-red-50 p-4 text-sm text-red-700" role="alert">
            Could not load this member. Check your access or return to the member list.
          </p>
        ) : (
          <>
            <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-slate-500">{member.data.code}</p>
                <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
                  {member.data.fullName}
                </h1>
                <p className="mt-2 text-sm text-slate-600">
                  Member since {date(member.data.joinedAt)}
                </p>
              </div>
              <Link
                className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
                href={`/members/${member.data.id}/edit`}
              >
                Edit member
              </Link>
            </div>

            <div className="mt-7 grid gap-5 lg:grid-cols-2">
              <DetailCard title="Contact and profile">
                <Detail label="Email" value={member.data.email} />
                <Detail label="Phone" value={member.data.phone} />
                <Detail label="Emergency contact" value={member.data.emergencyContact} />
                <Detail label="Date of birth" value={date(member.data.dob)} />
                <Detail label="Gender" value={member.data.gender} />
                <Detail
                  label="Location"
                  value={[member.data.city, member.data.state, member.data.country]
                    .filter(Boolean)
                    .join(', ')}
                />
                <Detail label="Address" value={member.data.address} />
              </DetailCard>
              <DetailCard title="Membership profile">
                <Detail label="Status" value={member.data.status} />
                <Detail label="Fitness goal" value={member.data.goal} />
                <Detail label="Enquiry source" value={member.data.source} />
                <Detail
                  label="Email communication"
                  value={member.data.emailCommunicationEnabled ? 'Enabled' : 'Disabled'}
                />
                <Detail label="Health notes" value={member.data.healthIssue} />
                <Detail
                  label="Linked enquiry"
                  value={
                    member.data.enquiry
                      ? `${member.data.enquiry.name} (${member.data.enquiry.status})`
                      : null
                  }
                />
              </DetailCard>
            </div>

            <div className="mt-7 grid gap-5 lg:grid-cols-2">
              <DetailCard title={`Subscriptions (${member.data.subscriptions?.length ?? 0})`}>
                {member.data.subscriptions?.length ? (
                  member.data.subscriptions.map(subscription => (
                    <div
                      className="flex items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-0"
                      key={subscription.id}
                    >
                      <div>
                        <p className="font-medium text-slate-900">
                          {subscription.plan?.name ?? `Subscription #${subscription.id}`}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {date(subscription.startDate)} – {date(subscription.endDate)}
                        </p>
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                        {subscription.status}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No subscriptions recorded.</p>
                )}
              </DetailCard>
              <DetailCard title={`Attendance history (${member.data.attendances?.length ?? 0})`}>
                {member.data.attendances?.length ? (
                  member.data.attendances.slice(0, 10).map(attendance => (
                    <div
                      className="flex items-center justify-between gap-3 border-b border-slate-100 py-3 last:border-0"
                      key={attendance.id}
                    >
                      <div>
                        <p className="font-medium text-slate-900">{date(attendance.checkedInAt)}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {new Date(attendance.checkedInAt).toLocaleTimeString()} –{' '}
                          {attendance.checkedOutAt
                            ? new Date(attendance.checkedOutAt).toLocaleTimeString()
                            : 'Still checked in'}
                        </p>
                      </div>
                      <span className="text-xs text-slate-500">
                        {attendance.durationMinutes == null
                          ? '—'
                          : `${attendance.durationMinutes} min`}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No attendance recorded.</p>
                )}
              </DetailCard>
            </div>
          </>
        )}
      </div>
    </ResourceLayout>
  );
}

function DetailCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-4 text-lg font-semibold text-slate-900">{title}</h2>
      {children}
    </section>
  );
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="grid grid-cols-[minmax(8rem,0.8fr)_1.2fr] gap-4 border-b border-slate-100 py-2.5 last:border-0">
      <span className="text-sm text-slate-500">{label}</span>
      <span className="break-words text-sm font-medium text-slate-800">{value || '—'}</span>
    </div>
  );
}
