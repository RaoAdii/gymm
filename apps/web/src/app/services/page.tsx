'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../lib/api';
import { ResourceLayout, useRequireAuth } from '../../components/resource-layout';
import { ResourceList } from '../../components/resource-list';

interface Service {
  id: number;
  name: string;
  description: string | null;
  isActive: boolean;
  status: string;
}

interface ServiceResponse {
  data: Service[];
  meta: { page: number; lastPage: number };
}

export default function ServicesPage() {
  const authenticated = useRequireAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const services = useQuery({
    queryKey: ['services', search, page],
    queryFn: async () =>
      (
        await api.get<ServiceResponse>('/v1/services', {
          params: { q: search || undefined, page, per_page: 10, sort: 'createdAt:desc' },
        })
      ).data,
    enabled: authenticated,
    retry: false,
  });

  return (
    <ResourceLayout active="services">
      <ResourceList
        columns={[
          {
            key: 'name',
            label: 'Name',
            render: row => <span className="font-medium text-slate-900">{row.name}</span>,
          },
          {
            key: 'description',
            label: 'Description',
            render: row => row.description || <span className="text-slate-400">—</span>,
          },
          {
            key: 'status',
            label: 'Status',
            render: row => (
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${row.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}
              >
                {row.status}
              </span>
            ),
          },
        ]}
        createHref="/services/new"
        createLabel="Add service"
        description="Manage the services your gym offers."
        isError={services.isError}
        isLoading={!authenticated || services.isPending}
        lastPage={services.data?.meta.lastPage ?? 1}
        onPageChange={setPage}
        onRetry={() => void services.refetch()}
        onSearchChange={value => {
          setSearch(value);
          setPage(1);
        }}
        page={page}
        renderActions={row => (
          <Link
            className="font-medium text-blue-700 hover:text-blue-800"
            href={`/services/${row.id}/edit`}
          >
            Edit
          </Link>
        )}
        rowId={row => row.id}
        rows={services.data?.data ?? []}
        search={search}
        searchPlaceholder="Search name or description"
        title="Services"
      />
    </ResourceLayout>
  );
}
