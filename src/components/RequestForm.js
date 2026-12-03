"use client";

import Link from "next/link";
import { useState } from "react";
import { REASON_LABELS } from "@/lib/labels";
import { REASONS } from "@/lib/rules";
import { ErrorAlert, buttonClass, cardClass, inputClass } from "./ui";

const EMPTY = {
  customerName: "",
  customerEmail: "",
  customerPhone: "",
  orderNumber: "",
  itemSku: "",
  itemName: "",
  quantity: "1",
  reason: "",
};

export default function RequestForm({ initialValues, submitLabel, onSubmit, cancelHref }) {
  const [values, setValues] = useState({ ...EMPTY, ...initialValues });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});
    setFormError(null);
    try {
      await onSubmit({
        ...values,
        customerPhone: values.customerPhone.trim() || null,
        quantity: Number(values.quantity),
      });
    } catch (err) {
      const byField = {};
      for (const issue of Array.isArray(err.details) ? err.details : []) {
        if (issue.field) byField[issue.field] = issue.message;
      }
      setFieldErrors(byField);
      setFormError(err);
      setSaving(false);
    }
  }

  const field = (name) => ({
    id: name,
    name,
    value: values[name],
    onChange: handleChange,
    className: inputClass,
    "aria-invalid": fieldErrors[name] ? true : undefined,
    "aria-describedby": fieldErrors[name] ? `${name}-error` : undefined,
  });

  const existingReference = formError?.details?.existingReference;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {formError && (
        <div className="space-y-2">
          <ErrorAlert error={formError} />
          {existingReference && (
            <Link href={`/requests/${existingReference}`} className="text-sm font-medium text-indigo-600 hover:underline">
              Open {existingReference} →
            </Link>
          )}
        </div>
      )}

      <fieldset className={`${cardClass} grid gap-4 p-4 sm:grid-cols-2`}>
        <legend className="sr-only">Customer</legend>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 sm:col-span-2">Customer</h2>
        <Field label="Full name" name="customerName" error={fieldErrors.customerName}>
          <input {...field("customerName")} required maxLength={120} autoComplete="off" />
        </Field>
        <Field label="Email" name="customerEmail" error={fieldErrors.customerEmail}>
          <input {...field("customerEmail")} type="email" required maxLength={254} autoComplete="off" />
        </Field>
        <Field label="Phone (optional)" name="customerPhone" error={fieldErrors.customerPhone}>
          <input {...field("customerPhone")} type="tel" maxLength={20} autoComplete="off" />
        </Field>
      </fieldset>

      <fieldset className={`${cardClass} grid gap-4 p-4 sm:grid-cols-2`}>
        <legend className="sr-only">Item</legend>
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 sm:col-span-2">Item being returned</h2>
        <Field label="Order number" name="orderNumber" error={fieldErrors.orderNumber}>
          <input {...field("orderNumber")} required maxLength={40} placeholder="ORD-10250" />
        </Field>
        <Field label="Item SKU" name="itemSku" error={fieldErrors.itemSku}>
          <input {...field("itemSku")} required maxLength={40} placeholder="SHOE-RUN-42" />
        </Field>
        <Field label="Item name" name="itemName" error={fieldErrors.itemName}>
          <input {...field("itemName")} required maxLength={160} />
        </Field>
        <Field label="Quantity" name="quantity" error={fieldErrors.quantity}>
          <input {...field("quantity")} type="number" required min={1} max={1000} step={1} />
        </Field>
        <Field label="Reason" name="reason" error={fieldErrors.reason}>
          <select {...field("reason")} required>
            <option value="" disabled>
              Choose a reason
            </option>
            {REASONS.map((r) => (
              <option key={r} value={r}>
                {REASON_LABELS[r]}
              </option>
            ))}
          </select>
        </Field>
      </fieldset>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={cancelHref} className={buttonClass()}>
          Cancel
        </Link>
        <button type="submit" className={buttonClass("primary")} disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function Field({ label, name, error, children }) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="mt-1">{children}</div>
      {error && (
        <p id={`${name}-error`} className="mt-1 text-sm text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
