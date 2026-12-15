'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import {
  getManagementResource,
  type ManagementField,
  type ManagementResource,
} from '../lib/management-resources';
import {
  apiErrorMessage,
  inputClassName,
  labelClassName,
  primaryButtonClassName,
  ResourceLayout,
  useRequireAuth,
} from './resource-layout';

type RecordValue = Record<string, unknown>;
type Mode = 'list' | 'create' | 'edit';
type Workflow = 'payment' | 'renewal' | 'leave-review';

interface PageResult {
  data: RecordValue[];
  meta: { page: number; lastPage: number; total?: number };
}

const workflowFields: Record<Workflow, ManagementField[]> = {
  payment: [
    { name: 'amount', label: 'Payment amount', type: 'number', required: true },
    {
      name: 'payment_method',
      label: 'Payment method',
      type: 'select',
      required: true,
      options: ['cash', 'card', 'upi', 'bank_transfer', 'cheque', 'other'].map(value => ({
        label: value.replaceAll('_', ' '),
        value,
      })),
    },
    { name: 'occurred_at', label: 'Payment date', type: 'date', required: true },
    { name: 'note', label: 'Note', type: 'textarea' },
  ],
  renewal: [
    { name: 'planId', label: 'Plan ID', type: 'number', required: true },
    { name: 'startDate', label: 'Start date', type: 'date', required: true },
    { name: 'endDate', label: 'End date', type: 'date' },
    { name: 'autoRenew', label: 'Auto renew', type: 'checkbox' },
  ],
  'leave-review': [
    {
      name: 'status',
      label: 'Decision',
      type: 'select',
      required: true,
      options: [
        { label: 'Approve', value: 'approved' },
        { label: 'Reject', value: 'rejected' },
      ],
    },
    { name: 'reviewNote', label: 'Review note', type: 'textarea' },
  ],
};

function asRecord(value: unknown): RecordValue | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as RecordValue)
    : undefined;
}

export function normalizePageResult(value: unknown, requestedPage: number): PageResult {
  if (Array.isArray(value)) {
    return { data: value as RecordValue[], meta: { page: requestedPage, lastPage: 1 } };
  }

  const envelope = asRecord(value);
  const nested = envelope?.data;
  if (Array.isArray(nested)) {
    const meta = asRecord(envelope?.meta);
    return {
      data: nested as RecordValue[],
      meta: {
        page: Number(meta?.page ?? requestedPage),
        lastPage: Math.max(1, Number(meta?.lastPage ?? 1)),
        total: Number(meta?.total ?? nested.length),
      },
    };
  }

  if (Array.isArray(asRecord(nested)?.data)) {
    const nestedPage = asRecord(nested);
    const meta = asRecord(nestedPage?.meta);
    return {
      data: nestedPage?.data as RecordValue[],
      meta: {
        page: Number(meta?.page ?? requestedPage),
        lastPage: Math.max(1, Number(meta?.lastPage ?? 1)),
        total: Number(meta?.total ?? (nestedPage?.data as unknown[]).length),
      },
    };
  }

  return { data: [], meta: { page: requestedPage, lastPage: 1, total: 0 } };
}

function valueAt(record: RecordValue, path: string): unknown {
  return path.split('.').reduce<unknown>((value, part) => asRecord(value)?.[part], record);
}

function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function fieldValue(field: ManagementField, value: unknown) {
  if (value === undefined || value === null) return '';
  if (field.type === 'checkbox') return Boolean(value);
  if (field.type === 'json') return JSON.stringify(value, null, 2);
  if (field.type === 'multi-select') {
    if (!Array.isArray(value)) return [];
    return value.map(item => {
      const role = asRecord(item)?.role;
      return String(asRecord(role)?.id ?? asRecord(item)?.id ?? item);
    });
  }
  if ((field.type === 'date' || field.type === 'datetime-local') && typeof value === 'string') {
    return field.type === 'date' ? value.slice(0, 10) : value.slice(0, 16);
  }
  return String(value);
}

function parseForm(form: HTMLFormElement, fields: ManagementField[]) {
  const formData = new FormData(form);
  const payload: RecordValue = {};
  for (const field of fields) {
    if (field.readOnly) continue;
    if (field.type === 'checkbox') {
      payload[field.name] = formData.get(field.name) === 'on';
      continue;
    }
    if (field.type === 'multi-select') {
      const values = formData.getAll(field.name).map(String).filter(Boolean);
      payload[field.name] = field.name === 'roleIds' ? values.map(Number) : values;
      continue;
    }

    const raw = String(formData.get(field.name) ?? '');
    if (!raw && !field.required) continue;
    if (field.type === 'number') {
      const numberValue = Number(raw);
      if (!Number.isFinite(numberValue)) throw new Error(`${field.label} must be a number.`);
      payload[field.name] = numberValue;
    } else if (field.type === 'json') {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('must be a JSON object');
        }
        payload[field.name] = parsed;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'contains invalid JSON';
        throw new Error(`${field.label} ${message}.`);
      }
    } else {
      payload[field.name] = raw;
    }
  }
  return payload;
}

function FieldControl({ field, value }: { field: ManagementField; value?: unknown }) {
  const shared = {
    id: `field-${field.name}`,
    name: field.name,
    required: field.required,
    className: inputClassName,
    defaultValue: fieldValue(field, value) as string,
  };

  if (field.type === 'checkbox') {
    return (
      <input
        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
        defaultChecked={Boolean(value ?? field.defaultValue)}
        id={shared.id}
        name={field.name}
        type="checkbox"
      />
    );
  }
  if (field.type === 'textarea' || field.type === 'json') {
    return (
      <textarea
        {...shared}
        className={`${inputClassName} min-h-28 font-${field.type === 'json' ? 'mono' : 'sans'}`}
        rows={field.type === 'json' ? 18 : 4}
      />
    );
  }
  if (field.type === 'multi-select') {
    return (
      <select
        className={inputClassName}
        defaultValue={fieldValue(field, value) as string[]}
        id={field.name === 'roleIds' ? 'field-roleIds' : `field-${field.name}`}
        multiple
        name={field.name}
        required={field.required}
        size={Math.min(8, Math.max(3, field.options?.length ?? 3))}
      >
        {field.options?.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === 'select') {
    return (
      <select {...shared}>
        <option value="">Select {field.label.toLowerCase()}</option>
        {field.options?.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }
  return (
    <input
      {...shared}
      max={field.type === 'number' ? 9999999999 : undefined}
      min={field.type === 'number' ? 0 : undefined}
      step={field.type === 'number' ? 'any' : undefined}
      type={field.name === 'password' ? 'password' : field.type}
    />
  );
}

export function ManagementResourcePage({ mode }: { mode: Mode }) {
  const params = useParams<{ resource: string; id?: string }>();
  const resource = getManagementResource(params.resource);
  const id = params.id;
  return resource ? (
    <ManagementResourceScreen id={id} mode={mode} resource={resource} />
  ) : (
    <ResourceLayout active="">
      <section className="rounded-xl border border-slate-200 bg-white p-8">
        <h1 className="text-xl font-semibold text-slate-900">Page not found</h1>
        <p className="mt-2 text-sm text-slate-600">This management area does not exist.</p>
        <Link className="mt-4 inline-block text-sm font-medium text-blue-700" href="/dashboard">
          Return to dashboard
        </Link>
      </section>
    </ResourceLayout>
  );
}

function ManagementResourceScreen({
  resource,
  mode,
  id,
}: {
  resource: ManagementResource;
  mode: Mode;
  id?: string;
}) {
  const authenticated = useRequireAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [workflowRecord, setWorkflowRecord] = useState<RecordValue | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const recordPath = resource.singleton ? resource.endpoint : `${resource.endpoint}/${id}`;

  const roleOptions = useQuery({
    queryKey: ['role-assignment-options'],
    queryFn: async () => {
      const [rolesResponse, profileResponse] = await Promise.all([
        api.get('/v1/roles'),
        api.get('/v1/me'),
      ]);
      const roleData = Array.isArray(rolesResponse.data)
        ? rolesResponse.data
        : ((asRecord(rolesResponse.data)?.data as unknown[] | undefined) ?? []);
      const profile = asRecord(profileResponse.data);
      const actorRoles = (profile?.roles as Array<{ name?: string }> | undefined) ?? [];
      const canAssign =
        actorRoles.some(role => role.name === 'super_admin') ||
        ((profile?.permissions as Array<{ name?: string }> | undefined) ?? []).some(
          permission => permission.name === 'assign roles'
        );
      const canAssignAll = actorRoles.some(role => role.name === 'super_admin');
      return {
        canAssign,
        options: roleData
          .map(asRecord)
          .filter((role): role is RecordValue => Boolean(role))
          .filter(
            role => canAssignAll || actorRoles.some(actorRole => actorRole.name === role.name)
          )
          .map(role => ({ label: String(role.name), value: String(role.id) })),
      };
    },
    enabled: authenticated && resource.slug === 'users' && mode !== 'list',
    retry: false,
  });

  const list = useQuery({
    queryKey: [resource.slug, search, page],
    queryFn: async () => {
      const response = await api.get(resource.endpoint, {
        params: { q: search || undefined, page, per_page: 15 },
      });
      return normalizePageResult(response.data, page);
    },
    enabled: authenticated && mode === 'list' && !resource.singleton,
    retry: false,
  });

  const record = useQuery({
    queryKey: [resource.slug, id ?? 'singleton'],
    queryFn: async () => {
      const response = await api.get(recordPath);
      const envelope = asRecord(response.data);
      return (envelope?.data ?? response.data) as RecordValue;
    },
    enabled: authenticated && (mode === 'edit' || (mode === 'list' && resource.singleton === true)),
    retry: false,
  });

  const save = useMutation({
    mutationFn: async (payload: RecordValue) => {
      if (resource.singleton) return api.put(resource.endpoint, payload);
      if (mode === 'edit') return api.put(recordPath, payload);
      return api.post(resource.endpoint, payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [resource.slug] });
      if (!resource.singleton) router.push(`/manage/${resource.slug}`);
      setFeedback('Changes saved.');
    },
  });

  const remove = useMutation({
    mutationFn: (recordId: string | number) => api.delete(`${resource.endpoint}/${recordId}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [resource.slug] });
      setFeedback('Record deleted.');
    },
  });

  const workflowMutation = useMutation({
    mutationFn: async (payload: RecordValue) => {
      if (!workflowRecord || !workflow) return;
      const recordId = String(workflowRecord.id);
      if (workflow === 'payment') {
        return api.post(`${resource.endpoint}/${recordId}/transactions`, payload, {
          headers: { 'Idempotency-Key': crypto.randomUUID() },
        });
      }
      if (workflow === 'renewal')
        return api.post(`${resource.endpoint}/${recordId}/renew`, payload);
      return api.post(`${resource.endpoint}/${recordId}/review`, payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [resource.slug] });
      setWorkflow(null);
      setWorkflowRecord(null);
      setFeedback('Action completed.');
    },
  });

  const activeFields = useMemo(() => {
    const fields = resource.fields.filter(field => {
      if (mode === 'create' && field.editOnly) return false;
      if (mode === 'edit' && field.createOnly) return false;
      if (field.name === 'roleIds' && !roleOptions.data?.canAssign) return false;
      return true;
    });
    return fields.map(field =>
      field.name === 'roleIds' ? { ...field, options: roleOptions.data?.options ?? [] } : field
    );
  }, [mode, resource.fields, roleOptions.data]);

  useEffect(() => {
    setFeedback(null);
  }, [resource.slug, mode, id]);

  if (!authenticated) {
    return (
      <ResourceLayout active={resource.slug}>
        <p aria-live="polite" className="text-sm text-slate-500">
          Checking sign-in…
        </p>
      </ResourceLayout>
    );
  }

  if (mode === 'create' || mode === 'edit' || resource.singleton) {
    const isLoadingRecord = (mode === 'edit' || resource.singleton) && record.isPending;
    const sourceRecord = asRecord(record.data);
    const formDefaults = resource.singleton
      ? { settings: record.data ? JSON.stringify(record.data, null, 2) : '' }
      : sourceRecord;

    return (
      <ResourceLayout active={resource.slug}>
        <div className="mx-auto max-w-3xl">
          {!resource.singleton && (
            <Link
              className="text-sm font-medium text-blue-700 hover:text-blue-800"
              href={`/manage/${resource.slug}`}
            >
              ← {resource.title}
            </Link>
          )}
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
            {resource.singleton
              ? resource.title
              : mode === 'edit'
                ? `Edit ${resource.title}`
                : `Add ${resource.title}`}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{resource.description}</p>
          {record.isError && (mode === 'edit' || resource.singleton) && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
              Could not load this record: {apiErrorMessage(record.error, 'request failed')}
            </p>
          )}
          {save.isError && (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
              {apiErrorMessage(save.error, 'Could not save changes.')}
            </p>
          )}
          {feedback && (
            <p className="mt-4 text-sm text-emerald-700" role="status">
              {feedback}
            </p>
          )}
          {isLoadingRecord ? (
            <p aria-live="polite" className="mt-6 text-sm text-slate-500">
              Loading record…
            </p>
          ) : (!resource.singleton && mode === 'create') || sourceRecord || resource.singleton ? (
            <form
              className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
              onSubmit={(event: FormEvent<HTMLFormElement>) => {
                event.preventDefault();
                try {
                  const payload = parseForm(event.currentTarget, activeFields);
                  save.mutate(resource.singleton ? (payload.settings as RecordValue) : payload);
                } catch (error) {
                  setFeedback(error instanceof Error ? error.message : 'Check the form values.');
                }
              }}
            >
              {activeFields.map(field => (
                <div key={field.name}>
                  <label className={labelClassName} htmlFor={`field-${field.name}`}>
                    {field.label}
                    {field.required ? ' *' : ''}
                  </label>
                  <FieldControl
                    field={field}
                    value={
                      (field.name === 'roleIds'
                        ? sourceRecord?.roles
                        : valueAt(formDefaults ?? {}, field.name)) ?? field.defaultValue
                    }
                  />
                </div>
              ))}
              <div className="flex flex-wrap gap-3 pt-2">
                <button className={primaryButtonClassName} disabled={save.isPending} type="submit">
                  {save.isPending ? 'Saving…' : 'Save changes'}
                </button>
                {!resource.singleton && (
                  <Link
                    className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-700"
                    href={`/manage/${resource.slug}`}
                  >
                    Cancel
                  </Link>
                )}
              </div>
            </form>
          ) : null}
        </div>
      </ResourceLayout>
    );
  }

  const rows = list.data?.data ?? [];
  return (
    <ResourceLayout active={resource.slug}>
      <section>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {resource.title}
            </h1>
            <p className="mt-1 text-sm text-slate-600">{resource.description}</p>
          </div>
          {!resource.readOnly && (
            <Link className={primaryButtonClassName} href={`/manage/${resource.slug}/new`}>
              {resource.createOnly ? 'Record check-in' : `Add ${resource.title.toLowerCase()}`}
            </Link>
          )}
        </div>

        {list.isError && (
          <div
            className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            role="alert"
          >
            Could not load records. {apiErrorMessage(list.error, '')}
            <button
              className="ml-2 font-medium underline"
              onClick={() => void list.refetch()}
              type="button"
            >
              Retry
            </button>
          </div>
        )}
        {remove.isError && (
          <p className="mt-4 text-sm text-red-700" role="alert">
            {apiErrorMessage(remove.error, 'Could not delete record.')}
          </p>
        )}
        {workflowMutation.isError && (
          <p className="mt-4 text-sm text-red-700" role="alert">
            {apiErrorMessage(workflowMutation.error, 'Action failed.')}
          </p>
        )}
        {feedback && (
          <p className="mt-4 text-sm text-emerald-700" role="status">
            {feedback}
          </p>
        )}

        <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-4">
            <label className="sr-only" htmlFor={`${resource.slug}-search`}>
              Search {resource.title}
            </label>
            <input
              className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              id={`${resource.slug}-search`}
              onChange={event => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder={`Search ${resource.title.toLowerCase()}`}
              type="search"
              value={search}
            />
          </div>
          {list.isPending ? (
            <p aria-live="polite" className="p-8 text-center text-sm text-slate-500">
              Loading {resource.title.toLowerCase()}…
            </p>
          ) : rows.length === 0 ? (
            <p className="p-10 text-center text-sm text-slate-500">
              No {resource.title.toLowerCase()} found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    {resource.columns.map(column => (
                      <th className="px-4 py-3 font-semibold" key={column.key}>
                        {column.label}
                      </th>
                    ))}
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row, index) => (
                    <tr className="hover:bg-slate-50" key={String(row.id ?? index)}>
                      {resource.columns.map(column => (
                        <td
                          className="max-w-64 truncate px-4 py-3 text-slate-700"
                          key={column.key}
                          title={displayValue(valueAt(row, column.key))}
                        >
                          {displayValue(valueAt(row, column.key))}
                        </td>
                      ))}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium">
                          {!resource.readOnly && !resource.createOnly && (
                            <Link
                              className="text-blue-700 hover:text-blue-900"
                              href={`/manage/${resource.slug}/${row.id}/edit`}
                            >
                              Edit
                            </Link>
                          )}
                          {resource.slug === 'invoices' && (
                            <InvoiceActions
                              onAction={action => {
                                setWorkflow(action);
                                setWorkflowRecord(row);
                              }}
                              resource={resource}
                              row={row}
                              onFeedback={setFeedback}
                            />
                          )}
                          {resource.slug === 'subscriptions' && (
                            <button
                              className="text-blue-700 hover:text-blue-900"
                              onClick={() => {
                                setWorkflow('renewal');
                                setWorkflowRecord(row);
                              }}
                              type="button"
                            >
                              Renew
                            </button>
                          )}
                          {resource.slug === 'staff-leaves' &&
                            String(row.status).toLowerCase() === 'pending' && (
                              <button
                                className="text-blue-700 hover:text-blue-900"
                                onClick={() => {
                                  setWorkflow('leave-review');
                                  setWorkflowRecord(row);
                                }}
                                type="button"
                              >
                                Review
                              </button>
                            )}
                          {resource.slug === 'communication-templates' && (
                            <TemplatePreview
                              resource={resource}
                              row={row}
                              onFeedback={setFeedback}
                            />
                          )}
                          {!resource.readOnly && !resource.noDelete && (
                            <button
                              className="text-red-700 hover:text-red-900"
                              disabled={remove.isPending}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Delete this ${resource.title.toLowerCase().replace(/s$/, '')}?`
                                  )
                                )
                                  remove.mutate(String(row.id));
                              }}
                              type="button"
                            >
                              Delete
                            </button>
                          )}
                          {resource.readOnly && <span className="text-slate-400">Read only</span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
            <span className="text-slate-500">
              Page {list.data?.meta.page ?? page} of {list.data?.meta.lastPage ?? 1}
            </span>
            <div className="flex gap-2">
              <button
                className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-50"
                disabled={page <= 1}
                onClick={() => setPage(value => Math.max(1, value - 1))}
                type="button"
              >
                Previous
              </button>
              <button
                className="rounded border border-slate-300 px-3 py-1.5 disabled:opacity-50"
                disabled={page >= (list.data?.meta.lastPage ?? 1)}
                onClick={() => setPage(value => value + 1)}
                type="button"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </section>

      {workflow && workflowRecord && (
        <WorkflowDialog
          fields={workflowFields[workflow]}
          isPending={workflowMutation.isPending}
          onClose={() => {
            setWorkflow(null);
            setWorkflowRecord(null);
            workflowMutation.reset();
          }}
          onSubmit={payload => workflowMutation.mutate(payload)}
          title={
            workflow === 'payment'
              ? 'Record invoice payment'
              : workflow === 'renewal'
                ? 'Renew subscription'
                : 'Review leave request'
          }
        />
      )}
    </ResourceLayout>
  );
}

function InvoiceActions({
  resource,
  row,
  onAction,
  onFeedback,
}: {
  resource: ManagementResource;
  row: RecordValue;
  onAction: (action: Workflow) => void;
  onFeedback: (message: string | null) => void;
}) {
  return (
    <>
      <button
        className="text-blue-700 hover:text-blue-900"
        onClick={() => onAction('payment')}
        type="button"
      >
        Record payment
      </button>
      <button
        className="text-blue-700 hover:text-blue-900"
        onClick={async () => {
          try {
            const response = await api.get(`${resource.endpoint}/${row.id}/pdf/download`, {
              responseType: 'blob',
            });
            const url = URL.createObjectURL(response.data as Blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `invoice-${String(row.number ?? row.id)}.pdf`;
            anchor.click();
            URL.revokeObjectURL(url);
            onFeedback('Invoice PDF downloaded.');
          } catch (error) {
            onFeedback(apiErrorMessage(error, 'Could not download invoice PDF.'));
          }
        }}
        type="button"
      >
        Download PDF
      </button>
    </>
  );
}

function TemplatePreview({
  resource,
  row,
  onFeedback,
}: {
  resource: ManagementResource;
  row: RecordValue;
  onFeedback: (message: string | null) => void;
}) {
  return (
    <button
      className="text-blue-700 hover:text-blue-900"
      onClick={async () => {
        try {
          const response = await api.post(`${resource.endpoint}/${row.id}/preview`);
          const preview = asRecord(response.data)?.data ?? response.data;
          onFeedback(JSON.stringify(preview, null, 2));
        } catch (error) {
          onFeedback(apiErrorMessage(error, 'Could not preview this template.'));
        }
      }}
      type="button"
    >
      Preview
    </button>
  );
}

function WorkflowDialog({
  fields,
  isPending,
  onClose,
  onSubmit,
  title,
}: {
  fields: ManagementField[];
  isPending: boolean;
  onClose: () => void;
  onSubmit: (payload: RecordValue) => void;
  title: string;
}) {
  const [error, setError] = useState<string | null>(null);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      role="presentation"
    >
      <section
        aria-labelledby="workflow-title"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-xl font-semibold text-slate-900" id="workflow-title">
            {title}
          </h2>
          <button
            aria-label="Close dialog"
            className="text-slate-500 hover:text-slate-900"
            onClick={onClose}
            type="button"
          >
            ✕
          </button>
        </div>
        {error && (
          <p className="mt-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        <form
          className="mt-5 space-y-4"
          onSubmit={event => {
            event.preventDefault();
            try {
              onSubmit(parseForm(event.currentTarget, fields));
            } catch (caught) {
              setError(caught instanceof Error ? caught.message : 'Check the form.');
            }
          }}
        >
          {fields.map(field => (
            <div key={field.name}>
              <label className={labelClassName} htmlFor={`field-${field.name}`}>
                {field.label}
                {field.required ? ' *' : ''}
              </label>
              <FieldControl field={field} value={field.defaultValue} />
            </div>
          ))}
          <div className="flex gap-3 pt-2">
            <button className={primaryButtonClassName} disabled={isPending} type="submit">
              {isPending ? 'Saving…' : 'Submit'}
            </button>
            <button
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm text-slate-700"
              onClick={onClose}
              type="button"
            >
              Cancel
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
