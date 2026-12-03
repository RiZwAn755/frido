"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { RESOLUTION_LABELS, STATUS_LABELS, TRANSITION_LABELS } from "@/lib/labels";
import { RESOLUTIONS, isEditable, isRemovable, nextStatuses, resolutionProblem } from "@/lib/rules";
import { ErrorAlert, buttonClass, cardClass, inputClass } from "./ui";

export default function ActionPanel({ request, onUpdated }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [approving, setApproving] = useState(false);

  const next = nextStatuses(request.status);
  const editable = isEditable(request.status);
  const removable = isRemovable(request.status);
  const url = `/api/requests/${request.reference}`;

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  function moveTo(to, extra = {}) {
    if (to === "REJECTED" && !window.confirm(`Reject ${request.reference}? This is final and cannot be undone.`)) {
      return;
    }
    return run(async () => {
      const { data } = await apiFetch(`${url}/transitions`, { method: "POST", body: { to, ...extra } });
      setApproving(false);
      onUpdated(data);
    });
  }

  function remove() {
    const ok = window.confirm(
      `Remove ${request.reference} from the desk? It will disappear from the list, but the record is kept.`
    );
    if (!ok) return;
    return run(async () => {
      await apiFetch(url, { method: "DELETE" });
      router.push("/");
    });
  }

  return (
    <section className={`${cardClass} space-y-4 p-4`}>
      <div className="flex flex-wrap items-center gap-2">
        {next.map((to) =>
          to === "APPROVED" ? (
            <button
              key={to}
              type="button"
              className={buttonClass("primary")}
              disabled={busy}
              onClick={() => setApproving((open) => !open)}
              aria-expanded={approving}
            >
              {TRANSITION_LABELS[to]}…
            </button>
          ) : (
            <button
              key={to}
              type="button"
              className={buttonClass(to === "REJECTED" ? "danger" : "primary")}
              disabled={busy}
              onClick={() => moveTo(to)}
            >
              {TRANSITION_LABELS[to]}
            </button>
          )
        )}

        {editable && (
          <Link href={`/requests/${request.reference}/edit`} className={buttonClass()}>
            Edit details
          </Link>
        )}

        {removable && (
          <button type="button" className={buttonClass("danger")} disabled={busy} onClick={remove}>
            Remove
          </button>
        )}

        {next.length === 0 && (
          <p className="text-sm text-slate-600">
            This request is {STATUS_LABELS[request.status].toLowerCase()} and closed. Notes can still be added.
          </p>
        )}
      </div>

      {approving && (
        <ApproveForm
          busy={busy}
          onCancel={() => setApproving(false)}
          onSubmit={(values) => moveTo("APPROVED", values)}
        />
      )}

      <ErrorAlert error={error} />
    </section>
  );
}

function ApproveForm({ busy, onSubmit, onCancel }) {
  const [resolution, setResolution] = useState("");
  const [amount, setAmount] = useState("");
  const [problem, setProblem] = useState(null);

  function handleSubmit(e) {
    e.preventDefault();
    const refundAmount = resolution === "REFUND" ? Number(amount) : null;
    const issue = resolutionProblem(resolution || null, refundAmount);
    if (issue) {
      setProblem(issue);
      return;
    }
    setProblem(null);
    onSubmit({ resolution, refundAmount });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
      <fieldset>
        <legend className="text-sm font-medium text-slate-900">How will this be resolved?</legend>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:gap-5">
          {RESOLUTIONS.map((value) => (
            <label key={value} className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="radio"
                name="resolution"
                value={value}
                checked={resolution === value}
                onChange={() => setResolution(value)}
                className="h-4 w-4 accent-indigo-600"
              />
              {RESOLUTION_LABELS[value]}
            </label>
          ))}
        </div>
      </fieldset>

      {resolution === "REFUND" && (
        <label className="block max-w-xs">
          <span className="text-sm font-medium text-slate-700">Refund amount (₹)</span>
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${inputClass} mt-1`}
          />
        </label>
      )}

      {problem && <p className="text-sm text-rose-600">{problem}</p>}

      <div className="flex gap-2">
        <button type="submit" className={buttonClass("primary")} disabled={busy}>
          {busy ? "Approving…" : "Confirm approval"}
        </button>
        <button type="button" className={buttonClass()} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}
