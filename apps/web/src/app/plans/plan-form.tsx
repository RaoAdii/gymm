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
  serviceId: z.number({ error: 'Select a service' }).int().min(1, 'Select a service'),
  name: z.string().trim().min(1, 'Enter a plan name').max(255),
  code: z.string().max(255),
  description: z.string(),
  days: z.number({ error: 'Enter the duration' }).int().min(1, 'Duration must be at least one day'),
  amount: z.number({ error: 'Enter the amount' }).min(0, 'Amount cannot be negative'),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']),
});

type PlanValues = z.infer<typeof schema>;
type PlanRecord = Omit<PlanValues, 'code' | 'description'> & {
  id: number;
  code: string | null;
  description: string | null;
};
interface ServiceOption {
  id: number;
  name: string;
}
interface ServiceResponse {
  data: ServiceOption[];
}

export default function PlanForm({ planId }: { planId?: number }) {
  const authenticated = useRequireAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const services = useQuery({
    queryKey: ['services', 'plan-form'],
    queryFn: async () =>
      (
        await api.get<ServiceResponse>('/v1/services', {
          params: { per_page: 100, sort: 'name:asc' },
        })
      ).data,
    enabled: authenticated,
    retry: false,
  });
  const record = useQuery({
    queryKey: ['plan', planId],
    queryFn: async () => (await api.get<PlanRecord>(`/v1/plans/${planId}`)).data,
    enabled: authenticated && planId !== undefined,
    retry: false,
  });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PlanValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      serviceId: 0,
      name: '',
      code: '',
      description: '',
      days: 30,
      amount: 0,
      status: 'ACTIVE',
    },
  });

  useEffect(() => {
    if (record.data) {
      reset({
        serviceId: record.data.serviceId,
        name: record.data.name,
        code: record.data.code ?? '',
        description: record.data.description ?? '',
        days: record.data.days,
        amount: Number(record.data.amount),
        status: record.data.status as PlanValues['status'],
      });
    }
  }, [record.data, reset]);

  const save = useMutation({
    mutationFn: async (values: PlanValues) => {
      const payload = {
        ...values,
        code: values.code.trim() || undefined,
        description: values.description.trim() || undefined,
      };
      return planId ? api.put(`/v1/plans/${planId}`, payload) : api.post('/v1/plans', payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['plans'] });
      router.push('/plans');
    },
  });

  if (!authenticated || services.isPending || (planId !== undefined && record.isPending)) {
    return (
      <ResourceLayout active="plans">
        <p aria-live="polite" className="text-sm text-slate-500">
          Loading plan form…
        </p>
      </ResourceLayout>
    );
  }

  return (
    <ResourceLayout active="plans">
      <div className="mx-auto max-w-2xl">
        <Link className="text-sm font-medium text-blue-700 hover:text-blue-800" href="/plans">
          ← Plans
        </Link>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
          {planId ? 'Edit plan' : 'Add plan'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Choose a service and set plan pricing and duration.
        </p>

        {(services.isError || record.isError) && (
          <div
            className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            role="alert"
          >
            {services.isError
              ? 'Could not load services for this form.'
              : 'Could not load this plan.'}{' '}
            <button
              className="font-medium underline"
              onClick={() => void (services.isError ? services.refetch() : record.refetch())}
              type="button"
            >
              Try again
            </button>
          </div>
        )}

        {(!planId || record.data) && (
          <form
            className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            onSubmit={handleSubmit(values => save.mutate(values))}
          >
            <div>
              <label className={labelClassName} htmlFor="plan-service">
                Service
              </label>
              <select
                className={inputClassName}
                id="plan-service"
                {...register('serviceId', { valueAsNumber: true })}
              >
                <option value={0}>Select a service</option>
                {(services.data?.data ?? []).map(service => (
                  <option key={service.id} value={service.id}>
                    {service.name}
                  </option>
                ))}
              </select>
              {errors.serviceId && (
                <p className="mt-1 text-sm text-red-700">{errors.serviceId.message}</p>
              )}
              {services.data?.data.length === 0 && (
                <p className="mt-1 text-sm text-amber-700">
                  Create a service before adding a plan.
                </p>
              )}
            </div>
            <div>
              <label className={labelClassName} htmlFor="plan-name">
                Name
              </label>
              <input
                className={inputClassName}
                id="plan-name"
                maxLength={255}
                {...register('name')}
              />
              {errors.name && <p className="mt-1 text-sm text-red-700">{errors.name.message}</p>}
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClassName} htmlFor="plan-code">
                  Code <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <input
                  className={inputClassName}
                  id="plan-code"
                  maxLength={255}
                  {...register('code')}
                />
                {errors.code && <p className="mt-1 text-sm text-red-700">{errors.code.message}</p>}
              </div>
              <div>
                <label className={labelClassName} htmlFor="plan-status">
                  Status
                </label>
                <select className={inputClassName} id="plan-status" {...register('status')}>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>
              <div>
                <label className={labelClassName} htmlFor="plan-days">
                  Duration (days)
                </label>
                <input
                  className={inputClassName}
                  id="plan-days"
                  min={1}
                  type="number"
                  {...register('days', { valueAsNumber: true })}
                />
                {errors.days && <p className="mt-1 text-sm text-red-700">{errors.days.message}</p>}
              </div>
              <div>
                <label className={labelClassName} htmlFor="plan-amount">
                  Amount
                </label>
                <input
                  className={inputClassName}
                  id="plan-amount"
                  min={0}
                  step="0.01"
                  type="number"
                  {...register('amount', { valueAsNumber: true })}
                />
                {errors.amount && (
                  <p className="mt-1 text-sm text-red-700">{errors.amount.message}</p>
                )}
              </div>
            </div>
            <div>
              <label className={labelClassName} htmlFor="plan-description">
                Description
              </label>
              <textarea
                className={inputClassName}
                id="plan-description"
                rows={3}
                {...register('description')}
              />
            </div>
            {save.isError && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                {apiErrorMessage(save.error, 'Could not save this plan.')}
              </p>
            )}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <Link
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                href="/plans"
              >
                Cancel
              </Link>
              <button
                className={primaryButtonClassName}
                disabled={
                  save.isPending ||
                  services.isError ||
                  record.isError ||
                  services.data?.data.length === 0
                }
                type="submit"
              >
                {save.isPending ? 'Saving…' : 'Save plan'}
              </button>
            </div>
          </form>
        )}
      </div>
    </ResourceLayout>
  );
}
