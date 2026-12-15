'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../lib/api';
import { ResourceLayout, useRequireAuth } from '../../components/resource-layout';
import { ResourceList } from '../../components/resource-list';

interface Member {
  id: number;
  code: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  gender: string;
  status: string;
}

interface MemberResponse {
  data: Member[];
  meta: { page: number; lastPage: number };
}

export default function MembersPage() {
  const authenticated = useRequireAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const members = useQuery({
    queryKey: ['members', search, page],
    queryFn: async () =>
      (
        await api.get<MemberResponse>('/v1/members', {
          params: { q: search || undefined, page, per_page: 10, sort: 'createdAt:desc' },
        })
      ).data,
    enabled: authenticated,
    retry: false,
  });

  return (
    <ResourceLayout active="members">
      <ResourceList
        columns={[
          {
            key: 'code',
            label: 'Member ID',
            render: row => <span className="font-mono text-xs text-slate-500">{row.code}</span>,
          },
          {
            key: 'fullName',
            label: 'Name',
            render: row => <span className="font-medium text-slate-900">{row.fullName}</span>,
          },
          {
            key: 'email',
            label: 'Email',
            render: row => row.email || <span className="text-slate-400">—</span>,
          },
          {
            key: 'phone',
            label: 'Phone',
            render: row => row.phone || <span className="text-slate-400">—</span>,
          },
          { key: 'gender', label: 'Gender', render: row => row.gender },
          {
            key: 'status',
            label: 'Status',
            render: row => (
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${row.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}
              >
                {row.status}
              </span>
            ),
          },
        ]}
        createHref="/members/new"
        createLabel="Add member"
        description="Keep member contact and profile details up to date."
        isError={members.isError}
        isLoading={!authenticated || members.isPending}
        lastPage={members.data?.meta.lastPage ?? 1}
        onPageChange={setPage}
        onRetry={() => void members.refetch()}
        onSearchChange={value => {
          setSearch(value);
          setPage(1);
        }}
        page={page}
        renderActions={row => (
          <div className="flex gap-3">
            <Link
              className="font-medium text-blue-700 hover:text-blue-800"
              href={`/members/${row.id}`}
            >
              View
            </Link>
            <Link
              className="font-medium text-blue-700 hover:text-blue-800"
              href={`/members/${row.id}/edit`}
            >
              Edit
            </Link>
          </div>
        )}
        rowId={row => row.id}
        rows={members.data?.data ?? []}
        search={search}
        searchPlaceholder="Search name, email, phone, or member ID"
        title="Members"
      />
    </ResourceLayout>
  );
}
