"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useApi } from "@/lib/useApi";
import { formatDate } from "@/lib/format";
import { REASON_LABELS, STATUS_LABELS } from "@/lib/labels";
import { REASONS, STATUSES } from "@/lib/rules";
import StatusBadge from "./StatusBadge";
import { ErrorAlert, LoadingState, buttonClass, cardClass, inputClass } from "./ui";

const SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "updatedAt:desc", label: "Recently updated" },
  { value: "customerName:asc", label: "Customer A–Z" },
  { value: "customerName:desc", label: "Customer Z–A" },
  { value: "status:asc", label: "Status" },
];

const QUERY_KEYS = ["q", "status", "reason", "sort", "order", "page"];
const SEARCH_DELAY_MS = 350;

export default function RequestList() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [searchText, setSearchText] = useState(searchParams.get("q") ?? "");
  const searchTimer = useRef(null);

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  const status = searchParams.get("status") ?? "";
  const reason = searchParams.get("reason") ?? "";
  const sort = `${searchParams.get("sort") ?? "createdAt"}:${searchParams.get("order") ?? "desc"}`;
  const hasFilters = Boolean(searchParams.get("q") || status || reason);

  const apiQuery = new URLSearchParams();
  for (const key of QUERY_KEYS) {
    const value = searchParams.get(key);
    if (value) apiQuery.set(key, value);
  }
  const { data, error, loading, reload } = useApi(`/api/requests?${apiQuery}`);

  function updateQuery(changes) {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value === "" || value == null) next.delete(key);
      else next.set(key, String(value));
    }
    if (!("page" in changes)) next.delete("page");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function handleSearchChange(e) {
    const value = e.target.value;
    setSearchText(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => updateQuery({ q: value.trim() }), SEARCH_DELAY_MS);
  }

  function handleSortChange(e) {
    const [field, order] = e.target.value.split(":");
    updateQuery({ sort: field, order });
  }

  function clearFilters() {
    clearTimeout(searchTimer.current);
    setSearchText("");
    router.replace(pathname, { scroll: false });
  }

  const items = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Return requests</h1>
        <p className="mt-1 text-sm text-slate-600">
          {pagination ? `${pagination.total} ${pagination.total === 1 ? "request" : "requests"} on the desk` : " "}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <label className="sm:col-span-2 lg:col-span-1">
          <span className="sr-only">Search</span>
          <input
            type="search"
            value={searchText}
            onChange={handleSearchChange}
            placeholder="Search customer, email, order or reference"
            className={inputClass}
          />
        </label>
        <label>
          <span className="sr-only">Status</span>
          <select value={status} onChange={(e) => updateQuery({ status: e.target.value })} className={inputClass}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Reason</span>
          <select value={reason} onChange={(e) => updateQuery({ reason: e.target.value })} className={inputClass}>
            <option value="">All reasons</option>
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {REASON_LABELS[r]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Sort by</span>
          <select value={sort} onChange={handleSortChange} className={inputClass}>
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && !loading ? (
        <ErrorAlert error={error} onRetry={reload} />
      ) : !data ? (
        <LoadingState label="Loading requests…" />
      ) : items.length === 0 ? (
        <EmptyState
          hasFilters={hasFilters}
          outOfRange={pagination.total > 0}
          onClear={clearFilters}
          onFirstPage={() => updateQuery({ page: 1 })}
        />
      ) : (
        <div aria-busy={loading} className={`${cardClass} overflow-hidden transition-opacity ${loading ? "opacity-60" : ""}`}>
          <RequestTable items={items} />
          <RequestCards items={items} />
          <Pagination pagination={pagination} disabled={loading} onPageChange={(page) => updateQuery({ page })} />
        </div>
      )}
    </div>
  );
}

function RequestTable({ items }) {
  return (
    <table className="hidden w-full text-left text-sm md:table">
      <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
        <tr>
          <th className="px-4 py-3 font-medium">Reference</th>
          <th className="px-4 py-3 font-medium">Customer</th>
          <th className="px-4 py-3 font-medium">Order / item</th>
          <th className="px-4 py-3 font-medium">Reason</th>
          <th className="px-4 py-3 font-medium">Status</th>
          <th className="px-4 py-3 font-medium">Raised</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {items.map((r) => (
          <tr key={r.id} className="hover:bg-slate-50">
            <td className="px-4 py-3">
              <Link href={`/requests/${r.reference}`} className="font-mono font-medium text-indigo-600 hover:underline">
                {r.reference}
              </Link>
            </td>
            <td className="max-w-56 px-4 py-3">
              <p className="truncate font-medium text-slate-900">{r.customerName}</p>
              <p className="truncate text-slate-500">{r.customerEmail}</p>
            </td>
            <td className="max-w-64 px-4 py-3">
              <p className="font-mono text-xs text-slate-700">{r.orderNumber}</p>
              <p className="truncate text-slate-500">
                {r.itemName} × {r.quantity}
              </p>
            </td>
            <td className="px-4 py-3 text-slate-700">{REASON_LABELS[r.reason]}</td>
            <td className="px-4 py-3">
              <StatusBadge status={r.status} />
            </td>
            <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDate(r.createdAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RequestCards({ items }) {
  return (
    <ul className="divide-y divide-slate-100 md:hidden">
      {items.map((r) => (
        <li key={r.id}>
          <Link href={`/requests/${r.reference}`} className="block px-4 py-3 hover:bg-slate-50">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-medium text-indigo-600">{r.reference}</span>
              <StatusBadge status={r.status} />
            </div>
            <p className="mt-1 font-medium text-slate-900">{r.customerName}</p>
            <p className="truncate text-sm text-slate-500">
              {r.orderNumber} · {r.itemName} × {r.quantity}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {REASON_LABELS[r.reason]} · {formatDate(r.createdAt)}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Pagination({ pagination, disabled, onPageChange }) {
  const { page, pageSize, total, totalPages } = pagination;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="text-slate-600">
        Showing {from}–{to} of {total}
      </p>
      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <button
          type="button"
          className={buttonClass()}
          disabled={disabled || page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </button>
        <span className="text-slate-600">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          className={buttonClass()}
          disabled={disabled || page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

function EmptyState({ hasFilters, outOfRange, onClear, onFirstPage }) {
  let title = "No return requests yet";
  let text = "Requests raised by agents will show up here.";
  let action = null;

  if (outOfRange) {
    title = "Nothing on this page";
    text = "There are fewer results than this page number.";
    action = (
      <button type="button" className={buttonClass()} onClick={onFirstPage}>
        Go to first page
      </button>
    );
  } else if (hasFilters) {
    title = "No requests match your search";
    text = "Try a different search term or remove some filters.";
    action = (
      <button type="button" className={buttonClass()} onClick={onClear}>
        Clear filters
      </button>
    );
  }

  return (
    <div className={`${cardClass} px-4 py-12 text-center`}>
      <p className="font-medium text-slate-900">{title}</p>
      <p className="mt-1 text-sm text-slate-500">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
