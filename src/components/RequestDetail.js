"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useApi } from "@/lib/useApi";
import { formatDateTime, formatMoney } from "@/lib/format";
import { REASON_LABELS, RESOLUTION_LABELS } from "@/lib/labels";
import ActionPanel from "./ActionPanel";
import NotesPanel from "./NotesPanel";
import StatusBadge from "./StatusBadge";
import { ErrorAlert, LoadingState, cardClass } from "./ui";

export default function RequestDetail() {
  const { reference } = useParams();
  const { data, error, loading, reload, setData } = useApi(`/api/requests/${reference}`);

  if (loading) return <LoadingState label="Loading request…" />;

  if (error) {
    return (
      <div className="space-y-4">
        <BackLink />
        {error.status === 404 ? (
          <div className={`${cardClass} px-4 py-12 text-center`}>
            <p className="font-medium text-slate-900">Request not found</p>
            <p className="mt-1 text-sm text-slate-500">
              {reference} doesn&apos;t exist or has been removed from the desk.
            </p>
          </div>
        ) : (
          <ErrorAlert error={error} onRetry={reload} />
        )}
      </div>
    );
  }

  const request = data.data;
  const replaceRequest = (updated) => setData({ data: updated });
  const appendNote = (note) => setData({ data: { ...request, notes: [...request.notes, note] } });

  return (
    <div className="space-y-5">
      <BackLink />

      <div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-2xl font-semibold tracking-tight">{request.reference}</h1>
          <StatusBadge status={request.status} />
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Raised {formatDateTime(request.createdAt)} · Updated {formatDateTime(request.updatedAt)}
        </p>
      </div>

      <ActionPanel request={request} onUpdated={replaceRequest} />

      <div className="grid gap-5 lg:grid-cols-5">
        <section className={`${cardClass} divide-y divide-slate-100 lg:col-span-3`}>
          <DetailGroup title="Customer">
            <DetailRow label="Name">{request.customerName}</DetailRow>
            <DetailRow label="Email">
              <a href={`mailto:${request.customerEmail}`} className="break-all text-indigo-600 hover:underline">
                {request.customerEmail}
              </a>
            </DetailRow>
            <DetailRow label="Phone">{request.customerPhone ?? "—"}</DetailRow>
          </DetailGroup>

          <DetailGroup title="Return">
            <DetailRow label="Order">
              <span className="font-mono">{request.orderNumber}</span>
            </DetailRow>
            <DetailRow label="Item">
              {request.itemName} <span className="font-mono text-xs text-slate-500">({request.itemSku})</span>
            </DetailRow>
            <DetailRow label="Quantity">{request.quantity}</DetailRow>
            <DetailRow label="Reason">{REASON_LABELS[request.reason]}</DetailRow>
          </DetailGroup>

          <DetailGroup title="Decision">
            <DetailRow label="Resolution">
              {request.resolution ? RESOLUTION_LABELS[request.resolution] : "Not decided yet"}
            </DetailRow>
            {request.refundAmount != null && (
              <DetailRow label="Refund amount">{formatMoney(request.refundAmount)}</DetailRow>
            )}
          </DetailGroup>
        </section>

        <div className="lg:col-span-2">
          <NotesPanel reference={request.reference} notes={request.notes} onAdded={appendNote} />
        </div>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/" className="inline-block text-sm text-slate-600 hover:text-slate-900">
      ← All requests
    </Link>
  );
}

function DetailGroup({ title, children }) {
  return (
    <div className="p-4">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      <dl className="mt-2 space-y-2">{children}</dl>
    </div>
  );
}

function DetailRow({ label, children }) {
  return (
    <div className="grid grid-cols-3 gap-3 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="col-span-2 text-slate-900">{children}</dd>
    </div>
  );
}
