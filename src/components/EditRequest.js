"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import { STATUS_LABELS } from "@/lib/labels";
import { isEditable } from "@/lib/rules";
import RequestForm from "./RequestForm";
import { ErrorAlert, LoadingState, cardClass } from "./ui";

export default function EditRequest() {
  const { reference } = useParams();
  const router = useRouter();
  const { data, error, loading, reload } = useApi(`/api/requests/${reference}`);
  const backHref = `/requests/${reference}`;

  if (loading) return <LoadingState label="Loading request…" />;

  const request = data?.data;

  async function saveChanges(values) {
    await apiFetch(`/api/requests/${reference}`, { method: "PATCH", body: values });
    router.push(backHref);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href={backHref} className="inline-block text-sm text-slate-600 hover:text-slate-900">
        ← Back to {reference}
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">Edit {reference}</h1>

      {error ? (
        <ErrorAlert error={error} onRetry={error.status === 404 ? undefined : reload} />
      ) : !isEditable(request.status) ? (
        <div className={`${cardClass} p-4 text-sm text-slate-700`}>
          This request is {STATUS_LABELS[request.status]}, so its customer and item details are locked.
        </div>
      ) : (
        <RequestForm
          initialValues={{
            customerName: request.customerName,
            customerEmail: request.customerEmail,
            customerPhone: request.customerPhone ?? "",
            orderNumber: request.orderNumber,
            itemSku: request.itemSku,
            itemName: request.itemName,
            quantity: String(request.quantity),
            reason: request.reason,
          }}
          submitLabel="Save changes"
          onSubmit={saveChanges}
          cancelHref={backHref}
        />
      )}
    </div>
  );
}
