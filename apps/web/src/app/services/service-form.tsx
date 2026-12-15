'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import api from '../../lib/api';
import {
  apiErrorMessage,
  inputClassName,
  labelClassName,
  primaryButtonClassName,
  ResourceLayout,
  useRequireAuth,
} from '../../components/resource-layout';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a service name').max(255),
  description: z.string(),
  isActive: z.boolean(),
});

type ServiceValues = z.infer<typeof schema>;
type ServiceRecord = Omit<ServiceValues, 'description'> & {
  id: number;
  description: string | null;
};

export default function ServiceForm({ serviceId }: { serviceId?: number }) {
  const authenticated = useRequireAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const record = useQuery({
    queryKey: ['service', serviceId],
    queryFn: async () => (await api.get<ServiceRecord>(`/v1/services/${serviceId}`)).data,
    enabled: authenticated && serviceId !== undefined,
    retry: false,
  });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ServiceValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', description: '', isActive: true },
  });

  useEffect(() => {
    if (record.data) {
      reset({
        name: record.data.name,
        description: record.data.description ?? '',
        isActive: record.data.isActive,
      });
    }
  }, [record.data, reset]);

  const save = useMutation({
    mutationFn: async (values: ServiceValues) => {
      const payload = { ...values, description: values.description.trim() || undefined };
      return serviceId
        ? api.put(`/v1/services/${serviceId}`, payload)
        : api.post('/v1/services', payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['services'] });
      router.push('/services');
    },
  });

  if (!authenticated || (serviceId !== undefined && record.isPending)) {
    return (
      <ResourceLayout active="services">
        <p aria-live="polite" className="text-sm text-slate-500">
          Loading service…
        </p>
      </ResourceLayout>
    );
  }

  return (
    <ResourceLayout active="services">
      <div className="mx-auto max-w-2xl">
        <Link className="text-sm font-medium text-blue-700 hover:text-blue-800" href="/services">
          ← Services
        </Link>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
          {serviceId ? 'Edit service' : 'Add service'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Set the name and availability of this service.
        </p>

        {record.isError && (
          <div
            className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            role="alert"
          >
            Could not load this service.{' '}
            <button
              className="font-medium underline"
              onClick={() => void record.refetch()}
              type="button"
            >
              Try again
            </button>
          </div>
        )}

        {(!serviceId || record.data) && (
          <form
            className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            onSubmit={handleSubmit(values => save.mutate(values))}
          >
            <div>
              <label className={labelClassName} htmlFor="service-name">
                Name
              </label>
              <input
                className={inputClassName}
                id="service-name"
                maxLength={255}
                {...register('name')}
              />
              {errors.name && <p className="mt-1 text-sm text-red-700">{errors.name.message}</p>}
            </div>
            <div>
              <label className={labelClassName} htmlFor="service-description">
                Description
              </label>
              <textarea
                className={inputClassName}
                id="service-description"
                rows={4}
                {...register('description')}
              />
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                type="checkbox"
                {...register('isActive')}
              />
              Active
            </label>

            {save.isError && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                {apiErrorMessage(save.error, 'Could not save this service.')}
              </p>
            )}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <Link
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                href="/services"
              >
                Cancel
              </Link>
              <button
                className={primaryButtonClassName}
                disabled={save.isPending || Boolean(record.isError)}
                type="submit"
              >
                {save.isPending ? 'Saving…' : 'Save service'}
              </button>
            </div>
          </form>
        )}
      </div>
    </ResourceLayout>
  );
}
