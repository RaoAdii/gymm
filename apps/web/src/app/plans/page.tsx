'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../lib/api';
import { ResourceLayout, useRequireAuth } from '../../components/resource-layout';
import { ResourceList } from '../../components/resource-list';

interface Plan {
  id: number;
  name: string;
  code: string | null;
  days: number;
  amount: number;
  status: string;
  service?: { id: number; name: string };
}

interface PlanResponse {
  data: Plan[];
  meta: { page: number; lastPage: number };
}

export default function PlansPage() {
  const authenticated = useRequireAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const plans = useQuery({
    queryKey: ['plans', search, page],
    queryFn: async () =>
      (
        await api.get<PlanResponse>('/v1/plans', {
          params: {
            q: search || undefined,
            page,
            per_page: 10,
            sort: 'createdAt:desc',
            include: 'service',
          },
        })
      ).data,
    enabled: authenticated,
    retry: false,
  });

  return (
    <ResourceLayout active="plans">
      <ResourceList
        columns={[
          {
            key: 'name',
            label: 'Plan',
            render: row => <span className="font-medium text-slate-900">{row.name}</span>,
          },
          {
            key: 'code',
            label: 'Code',
            render: row => row.code || <span className="text-slate-400">—</span>,
          },
          {
            key: 'service',
            label: 'Service',
            render: row =>
              row.service?.name ?? <span className="text-slate-400">Not available</span>,
          },
          { key: 'duration', label: 'Duration', render: row => `${row.days} days` },
          {
            key: 'amount',
            label: 'Amount',
            render: row =>
              Number(row.amount).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }),
          },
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
        createHref="/plans/new"
        createLabel="Add plan"
        description="Configure membership plans, pricing, and duration."
        isError={plans.isError}
        isLoading={!authenticated || plans.isPending}
        lastPage={plans.data?.meta.lastPage ?? 1}
        onPageChange={setPage}
        onRetry={() => void plans.refetch()}
        onSearchChange={value => {
          setSearch(value);
          setPage(1);
        }}
        page={page}
        renderActions={row => (
          <Link
            className="font-medium text-blue-700 hover:text-blue-800"
            href={`/plans/${row.id}/edit`}
          >
            Edit
          </Link>
        )}
        rowId={row => row.id}
        rows={plans.data?.data ?? []}
        search={search}
        searchPlaceholder="Search name, code, or description"
        title="Plans"
      />
    </ResourceLayout>
  );
}
