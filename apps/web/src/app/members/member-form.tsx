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

const optionalEmail = z.union([z.string().email('Enter a valid email address'), z.literal('')]);
const schema = z.object({
  firstName: z.string().trim().min(1, 'Enter a first name').max(255),
  lastName: z.string().trim().min(1, 'Enter a last name').max(255),
  email: optionalEmail,
  phone: z.string().max(255),
  emergencyContact: z.string().max(255),
  healthIssue: z.string(),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']),
  dob: z.string().min(1, 'Enter a date of birth'),
  address: z.string(),
  city: z.string().max(255),
  state: z.string().max(255),
  country: z.string().max(255),
  pincode: z.string(),
  source: z.string().max(255),
  goal: z.string().max(255),
  emailCommunicationEnabled: z.boolean(),
  joinedAt: z.string(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']),
});

type MemberValues = z.infer<typeof schema>;
type MemberRecord = Omit<
  MemberValues,
  | 'email'
  | 'phone'
  | 'emergencyContact'
  | 'healthIssue'
  | 'address'
  | 'city'
  | 'state'
  | 'country'
  | 'pincode'
  | 'source'
  | 'goal'
> & {
  id: number;
  email: string | null;
  phone: string | null;
  emergencyContact: string | null;
  healthIssue: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pincode: string | null;
  source: string | null;
  goal: string | null;
  joinedAt: string;
};

const today = new Date().toISOString().slice(0, 10);

export default function MemberForm({ memberId }: { memberId?: number }) {
  const authenticated = useRequireAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const record = useQuery({
    queryKey: ['member', memberId],
    queryFn: async () => (await api.get<MemberRecord>(`/v1/members/${memberId}`)).data,
    enabled: authenticated && memberId !== undefined,
    retry: false,
  });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MemberValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      emergencyContact: '',
      healthIssue: '',
      gender: 'MALE',
      dob: '',
      address: '',
      city: '',
      state: '',
      country: '',
      pincode: '',
      source: 'promotions',
      goal: 'fitness',
      emailCommunicationEnabled: true,
      joinedAt: today,
      status: 'ACTIVE',
    },
  });

  useEffect(() => {
    if (record.data) {
      reset({
        firstName: record.data.firstName,
        lastName: record.data.lastName,
        email: record.data.email ?? '',
        phone: record.data.phone ?? '',
        emergencyContact: record.data.emergencyContact ?? '',
        healthIssue: record.data.healthIssue ?? '',
        gender: record.data.gender as MemberValues['gender'],
        dob: record.data.dob.slice(0, 10),
        address: record.data.address ?? '',
        city: record.data.city ?? '',
        state: record.data.state ?? '',
        country: record.data.country ?? '',
        pincode: record.data.pincode ?? '',
        source: record.data.source ?? '',
        goal: record.data.goal ?? '',
        emailCommunicationEnabled: record.data.emailCommunicationEnabled,
        joinedAt: record.data.joinedAt.slice(0, 10),
        status: record.data.status as MemberValues['status'],
      });
    }
  }, [record.data, reset]);

  const save = useMutation({
    mutationFn: async (values: MemberValues) => {
      const payload = {
        ...values,
        email: values.email || undefined,
        phone: values.phone.trim() || undefined,
        emergencyContact: values.emergencyContact.trim() || undefined,
        healthIssue: values.healthIssue.trim() || undefined,
        address: values.address.trim() || undefined,
        city: values.city.trim() || undefined,
        state: values.state.trim() || undefined,
        country: values.country.trim() || undefined,
        pincode: values.pincode.trim() || undefined,
        source: values.source.trim() || undefined,
        goal: values.goal.trim() || undefined,
        joinedAt: values.joinedAt || undefined,
      };
      return memberId
        ? api.put(`/v1/members/${memberId}`, payload)
        : api.post('/v1/members', payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['members'] });
      router.push('/members');
    },
  });

  if (!authenticated || (memberId !== undefined && record.isPending)) {
    return (
      <ResourceLayout active="members">
        <p aria-live="polite" className="text-sm text-slate-500">
          Loading member…
        </p>
      </ResourceLayout>
    );
  }

  return (
    <ResourceLayout active="members">
      <div className="mx-auto max-w-3xl">
        <Link className="text-sm font-medium text-blue-700 hover:text-blue-800" href="/members">
          ← Members
        </Link>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
          {memberId ? 'Edit member' : 'Add member'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Record member identity, contact, and profile information.
        </p>
        {record.isError && (
          <div
            className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            role="alert"
          >
            Could not load this member.{' '}
            <button
              className="font-medium underline"
              onClick={() => void record.refetch()}
              type="button"
            >
              Try again
            </button>
          </div>
        )}

        {(!memberId || record.data) && (
          <form
            className="mt-6 space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            onSubmit={handleSubmit(values => save.mutate(values))}
          >
            <section className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClassName} htmlFor="member-first-name">
                  First name
                </label>
                <input
                  className={inputClassName}
                  id="member-first-name"
                  maxLength={255}
                  {...register('firstName')}
                />
                {errors.firstName && (
                  <p className="mt-1 text-sm text-red-700">{errors.firstName.message}</p>
                )}
              </div>
              <div>
                <label className={labelClassName} htmlFor="member-last-name">
                  Last name
                </label>
                <input
                  className={inputClassName}
                  id="member-last-name"
                  maxLength={255}
                  {...register('lastName')}
                />
                {errors.lastName && (
                  <p className="mt-1 text-sm text-red-700">{errors.lastName.message}</p>
                )}
              </div>
              <div>
                <label className={labelClassName} htmlFor="member-email">
                  Email <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <input
                  className={inputClassName}
                  id="member-email"
                  type="email"
                  {...register('email')}
                />
                {errors.email && (
                  <p className="mt-1 text-sm text-red-700">{errors.email.message}</p>
                )}
              </div>
              <div>
                <label className={labelClassName} htmlFor="member-phone">
                  Phone
                </label>
                <input
                  className={inputClassName}
                  id="member-phone"
                  maxLength={255}
                  type="tel"
                  {...register('phone')}
                />
              </div>
              <div>
                <label className={labelClassName} htmlFor="member-gender">
                  Gender
                </label>
                <select className={inputClassName} id="member-gender" {...register('gender')}>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className={labelClassName} htmlFor="member-dob">
                  Date of birth
                </label>
                <input
                  className={inputClassName}
                  id="member-dob"
                  type="date"
                  {...register('dob')}
                />
                {errors.dob && <p className="mt-1 text-sm text-red-700">{errors.dob.message}</p>}
              </div>
            </section>

            <section className="space-y-5 border-t border-slate-100 pt-5">
              <h2 className="text-sm font-semibold text-slate-900">Profile</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClassName} htmlFor="member-status">
                    Status
                  </label>
                  <select className={inputClassName} id="member-status" {...register('status')}>
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </div>
                <div>
                  <label className={labelClassName} htmlFor="member-joined">
                    Joined on
                  </label>
                  <input
                    className={inputClassName}
                    id="member-joined"
                    type="date"
                    {...register('joinedAt')}
                  />
                </div>
                <div>
                  <label className={labelClassName} htmlFor="member-source">
                    Source
                  </label>
                  <input
                    className={inputClassName}
                    id="member-source"
                    maxLength={255}
                    {...register('source')}
                  />
                </div>
                <div>
                  <label className={labelClassName} htmlFor="member-goal">
                    Goal
                  </label>
                  <input
                    className={inputClassName}
                    id="member-goal"
                    maxLength={255}
                    {...register('goal')}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClassName} htmlFor="member-health">
                    Health issues
                  </label>
                  <textarea
                    className={inputClassName}
                    id="member-health"
                    rows={2}
                    {...register('healthIssue')}
                  />
                </div>
              </div>
            </section>

            <section className="space-y-5 border-t border-slate-100 pt-5">
              <h2 className="text-sm font-semibold text-slate-900">
                Address and emergency contact
              </h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={labelClassName} htmlFor="member-address">
                    Address
                  </label>
                  <input className={inputClassName} id="member-address" {...register('address')} />
                </div>
                <div>
                  <label className={labelClassName} htmlFor="member-city">
                    City
                  </label>
                  <input className={inputClassName} id="member-city" {...register('city')} />
                </div>
                <div>
                  <label className={labelClassName} htmlFor="member-state">
                    State / province
                  </label>
                  <input className={inputClassName} id="member-state" {...register('state')} />
                </div>
                <div>
                  <label className={labelClassName} htmlFor="member-country">
                    Country
                  </label>
                  <input className={inputClassName} id="member-country" {...register('country')} />
                </div>
                <div>
                  <label className={labelClassName} htmlFor="member-pincode">
                    Postal code
                  </label>
                  <input className={inputClassName} id="member-pincode" {...register('pincode')} />
                </div>
                <div>
                  <label className={labelClassName} htmlFor="member-emergency">
                    Emergency contact
                  </label>
                  <input
                    className={inputClassName}
                    id="member-emergency"
                    type="tel"
                    {...register('emergencyContact')}
                  />
                </div>
              </div>
            </section>

            <label className="flex items-start gap-2 border-t border-slate-100 pt-5 text-sm text-slate-700">
              <input
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                type="checkbox"
                {...register('emailCommunicationEnabled')}
              />
              <span>Enable email communications</span>
            </label>

            {save.isError && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                {apiErrorMessage(save.error, 'Could not save this member.')}
              </p>
            )}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <Link
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                href="/members"
              >
                Cancel
              </Link>
              <button
                className={primaryButtonClassName}
                disabled={save.isPending || Boolean(record.isError)}
                type="submit"
              >
                {save.isPending ? 'Saving…' : 'Save member'}
              </button>
            </div>
          </form>
        )}
      </div>
    </ResourceLayout>
  );
}
