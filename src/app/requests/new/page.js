"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import RequestForm from "@/components/RequestForm";

export default function NewRequestPage() {
  const router = useRouter();

  async function createRequest(values) {
    const { data } = await apiFetch("/api/requests", { method: "POST", body: values });
    router.push(`/requests/${data.reference}`);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/" className="inline-block text-sm text-slate-600 hover:text-slate-900">
        ← All requests
      </Link>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Raise a return request</h1>
        <p className="mt-1 text-sm text-slate-600">A reference number is generated when the request is saved.</p>
      </div>
      <RequestForm submitLabel="Create request" onSubmit={createRequest} cancelHref="/" />
    </div>
  );
}
