"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { ErrorAlert, buttonClass, cardClass, inputClass } from "./ui";

export default function NotesPanel({ reference, notes, onAdded }) {
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { data } = await apiFetch(`/api/requests/${reference}/notes`, { method: "POST", body: { body } });
      onAdded(data);
      setBody("");
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={`${cardClass} p-4`}>
      <h2 className="font-semibold text-slate-900">
        Notes <span className="font-normal text-slate-500">({notes.length})</span>
      </h2>

      {notes.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No notes yet.</p>
      ) : (
        <ol className="mt-3 space-y-3">
          {notes.map((note) => (
            <li key={note.id} className="border-l-2 border-indigo-200 pl-3">
              <p className="whitespace-pre-wrap break-words text-sm text-slate-800">{note.body}</p>
              <time dateTime={note.createdAt} className="mt-0.5 block text-xs text-slate-500">
                {formatDateTime(note.createdAt)}
              </time>
            </li>
          ))}
        </ol>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-2 border-t border-slate-100 pt-4">
        <label htmlFor="note-body" className="text-sm font-medium text-slate-700">
          Add a note
        </label>
        <textarea
          id="note-body"
          rows={3}
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="What happened, what you checked, what was agreed…"
          className={inputClass}
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">Notes can&apos;t be edited or deleted once saved.</p>
          <button type="submit" className={buttonClass("primary")} disabled={saving || !body.trim()}>
            {saving ? "Saving…" : "Add note"}
          </button>
        </div>
        <ErrorAlert error={error} />
      </form>
    </section>
  );
}
