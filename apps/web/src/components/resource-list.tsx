'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

export interface ResourceColumn<T> {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
}

export function ResourceList<T>({
  title,
  description,
  search,
  onSearchChange,
  searchPlaceholder,
  createHref,
  createLabel,
  columns,
  rows,
  rowId,
  renderActions,
  isLoading,
  isError,
  onRetry,
  page,
  lastPage,
  onPageChange,
}: {
  title: string;
  description: string;
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  createHref: string;
  createLabel: string;
  columns: ResourceColumn<T>[];
  rows: T[];
  rowId: (row: T) => string | number;
  renderActions: (row: T) => ReactNode;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  page: number;
  lastPage: number;
  onPageChange: (page: number) => void;
}) {
  return (
    <section>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{description}</p>
        </div>
        <Link
          className="inline-flex justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          href={createHref}
        >
          {createLabel}
        </Link>
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-4">
          <label className="sr-only" htmlFor={`${title.toLowerCase()}-search`}>
            Search {title.toLowerCase()}
          </label>
          <input
            className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            id={`${title.toLowerCase()}-search`}
            onChange={event => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
            type="search"
            value={search}
          />
        </div>

        {isLoading ? (
          <p aria-live="polite" className="p-8 text-center text-sm text-slate-500">
            Loading {title.toLowerCase()}…
          </p>
        ) : isError ? (
          <div className="p-8 text-center" role="alert">
            <p className="text-sm text-red-700">Could not load {title.toLowerCase()}.</p>
            <button
              className="mt-3 text-sm font-medium text-blue-700 hover:text-blue-800"
              onClick={onRetry}
              type="button"
            >
              Try again
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-medium text-slate-900">
              {search ? 'No matching records' : `No ${title.toLowerCase()} yet`}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {search
                ? 'Try another search.'
                : `Create your first ${title.toLowerCase()} to get started.`}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    {columns.map(column => (
                      <th className="px-5 py-3 font-medium" key={column.key} scope="col">
                        {column.label}
                      </th>
                    ))}
                    <th className="px-5 py-3 font-medium" scope="col">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map(row => (
                    <tr className="hover:bg-slate-50/70" key={rowId(row)}>
                      {columns.map(column => (
                        <td className="whitespace-nowrap px-5 py-4 text-slate-700" key={column.key}>
                          {column.render(row)}
                        </td>
                      ))}
                      <td className="whitespace-nowrap px-5 py-4">{renderActions(row)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-sm text-slate-600">
              <span>
                Page {page} of {Math.max(lastPage, 1)}
              </span>
              <div className="flex gap-2">
                <button
                  className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={page <= 1}
                  onClick={() => onPageChange(page - 1)}
                  type="button"
                >
                  Previous
                </button>
                <button
                  className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={page >= lastPage}
                  onClick={() => onPageChange(page + 1)}
                  type="button"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
