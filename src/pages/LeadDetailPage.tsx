import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { formatCurrency, formatDate, formatDateTime } from "../lib/formatters";
import {
  LEAD_PRIORITIES,
  LEAD_STATUSES,
  priorityLabel,
  statusLabel,
} from "../lib/lead-utils";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import type { Lead, LeadNote, LeadPriority, LeadStatus } from "../types/database";
import { PriorityBadge, StatusBadge } from "../components/StatusBadge";

type EditableState = {
  status: LeadStatus;
  priority: LeadPriority;
  expected_value: number;
  next_follow_up_date: string;
};

export function LeadDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [lead, setLead] = useState<Lead | null>(null);
  const [notes, setNotes] = useState<LeadNote[]>([]);
  const [editable, setEditable] = useState<EditableState | null>(null);
  const [noteText, setNoteText] = useState("");
  const [noteType, setNoteType] = useState("general");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      navigate("/");
      return;
    }

    void loadLead(id);
  }, [id, navigate]);

  async function loadLead(leadId: string) {
    if (!supabase) {
      setLoading(false);
      setError("Supabase environment variables are missing.");
      return;
    }

    setLoading(true);
    setError(null);

    const [leadResult, notesResult] = await Promise.all([
      supabase.from("leads").select("*").eq("id", leadId).single(),
      supabase.from("lead_notes").select("*").eq("lead_id", leadId).order("created_at", { ascending: false }),
    ]);

    if (leadResult.error) {
      setError(leadResult.error.message);
      setLead(null);
      setEditable(null);
    } else {
      const row = leadResult.data as Lead;
      setLead(row);
      setEditable({
        status: row.status,
        priority: row.priority,
        expected_value: row.expected_value,
        next_follow_up_date: row.next_follow_up_date || "",
      });
    }

    if (notesResult.error) {
      setError(notesResult.error.message);
      setNotes([]);
    } else {
      setNotes((notesResult.data as LeadNote[]) ?? []);
    }

    setLoading(false);
  }

  async function saveEditableFields() {
    if (!supabase || !lead || !editable) {
      return;
    }

    setSaving(true);
    setError(null);

    const { error: updateError } = await supabase
      .from("leads")
      .update({
        status: editable.status,
        priority: editable.priority,
        expected_value: editable.expected_value,
        next_follow_up_date: editable.next_follow_up_date || null,
      })
      .eq("id", lead.id);

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    await supabase.from("lead_activities").insert({
      lead_id: lead.id,
      activity_type: "lead_updated",
      activity_meta: {
        status: editable.status,
        priority: editable.priority,
        expected_value: editable.expected_value,
        next_follow_up_date: editable.next_follow_up_date || null,
      },
    });

    await loadLead(lead.id);
    setSaving(false);
  }

  async function setLeadStatus(status: LeadStatus) {
    if (!supabase || !lead || !editable) {
      return;
    }

    setSaving(true);
    setError(null);

    const { error: updateError } = await supabase
      .from("leads")
      .update({ status, last_contacted_at: new Date().toISOString() })
      .eq("id", lead.id);

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    await supabase.from("lead_activities").insert({
      lead_id: lead.id,
      activity_type: "status_changed",
      activity_meta: { status },
    });

    setEditable({ ...editable, status });
    await loadLead(lead.id);
    setSaving(false);
  }

  async function handleAddNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !lead || !noteText.trim()) {
      return;
    }

    setSaving(true);
    setError(null);

    const now = new Date().toISOString();
    const { error: insertNoteError } = await supabase.from("lead_notes").insert({
      lead_id: lead.id,
      note_text: noteText.trim(),
      note_type: noteType,
      created_at: now,
    });

    if (insertNoteError) {
      setError(insertNoteError.message);
      setSaving(false);
      return;
    }

    await supabase.from("lead_activities").insert({
      lead_id: lead.id,
      activity_type: "note_added",
      activity_meta: { note_type: noteType },
      created_at: now,
    });

    await supabase.from("leads").update({ last_contacted_at: now }).eq("id", lead.id);

    setNoteText("");
    setNoteType("general");
    await loadLead(lead.id);
    setSaving(false);
  }

  if (!isSupabaseConfigured) {
    return (
      <p className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to use the detail page.
      </p>
    );
  }

  if (loading) {
    return <p className="text-sm text-slate-500">Loading lead details...</p>;
  }

  if (!lead || !editable) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-rose-700">{error || "Lead not found."}</p>
        <Link className="text-sm font-medium text-indigo-600 hover:underline" to="/">
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline">
            Back to dashboard
          </Link>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{lead.company_name}</h1>
          <p className="mt-1 text-sm text-slate-500">Lead details and activity timeline</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setLeadStatus("qualified")}
            disabled={saving}
            className="rounded-md border border-violet-300 bg-violet-50 px-3 py-2 text-sm font-medium text-violet-700 hover:bg-violet-100 disabled:opacity-50"
          >
            Mark Qualified
          </button>
          <button
            type="button"
            onClick={() => setLeadStatus("won")}
            disabled={saving}
            className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
          >
            Mark Won
          </button>
          <button
            type="button"
            onClick={() => setLeadStatus("lost")}
            disabled={saving}
            className="rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            Mark Lost
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-rose-700">{error}</p>}

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-slate-900">Lead Information</h2>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Contact Name</dt>
                <dd className="mt-1 font-medium text-slate-900">{lead.contact_name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="mt-1 font-medium text-slate-900">{lead.email || "-"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Phone</dt>
                <dd className="mt-1 font-medium text-slate-900">{lead.phone || "-"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Source</dt>
                <dd className="mt-1 font-medium text-slate-900">{lead.source || "-"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Last Contacted</dt>
                <dd className="mt-1 font-medium text-slate-900">{formatDateTime(lead.last_contacted_at)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Created At</dt>
                <dd className="mt-1 font-medium text-slate-900">{formatDateTime(lead.created_at)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-slate-900">Lead Notes</h2>
            <div className="mt-4 space-y-4">
              {notes.length === 0 && <p className="text-sm text-slate-500">No notes yet.</p>}
              {notes.map((note) => (
                <article key={note.id} className="border-l-2 border-slate-200 pl-4">
                  <p className="text-sm font-medium text-slate-900">{note.note_text}</p>
                  <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">
                    {note.note_type} | {formatDateTime(note.created_at)}
                  </p>
                </article>
              ))}
            </div>

            <form onSubmit={handleAddNote} className="mt-6 space-y-3 border-t border-slate-200 pt-4">
              <h3 className="text-sm font-semibold text-slate-900">Add Note</h3>
              <select
                value={noteType}
                onChange={(event) => setNoteType(event.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="general">General</option>
                <option value="call">Call</option>
                <option value="email">Email</option>
                <option value="meeting">Meeting</option>
              </select>
              <textarea
                required
                value={noteText}
                onChange={(event) => setNoteText(event.target.value)}
                placeholder="Write a follow-up note"
                className="h-24 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none ring-indigo-300 focus:ring"
              />
              <button
                type="submit"
                disabled={saving}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Add Note
              </button>
            </form>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-slate-900">Editable Fields</h2>
            <div className="mt-4 space-y-4 text-sm">
              <label className="block space-y-1">
                <span className="text-slate-500">Status</span>
                <select
                  value={editable.status}
                  onChange={(event) =>
                    setEditable((prev) =>
                      prev
                        ? { ...prev, status: event.target.value as LeadStatus }
                        : prev
                    )
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                >
                  {LEAD_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-slate-500">Priority</span>
                <select
                  value={editable.priority}
                  onChange={(event) =>
                    setEditable((prev) =>
                      prev
                        ? { ...prev, priority: event.target.value as LeadPriority }
                        : prev
                    )
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                >
                  {LEAD_PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {priorityLabel(priority)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-slate-500">Expected Value (USD)</span>
                <input
                  type="number"
                  min={0}
                  value={editable.expected_value}
                  onChange={(event) =>
                    setEditable((prev) =>
                      prev ? { ...prev, expected_value: Number(event.target.value || 0) } : prev
                    )
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-500">Next Follow-up Date</span>
                <input
                  type="date"
                  value={editable.next_follow_up_date}
                  onChange={(event) =>
                    setEditable((prev) =>
                      prev ? { ...prev, next_follow_up_date: event.target.value } : prev
                    )
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={saveEditableFields}
              disabled={saving}
              className="mt-5 w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-slate-900">Current Snapshot</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                <StatusBadge status={lead.status} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Priority</span>
                <PriorityBadge priority={lead.priority} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Expected Value</span>
                <span className="font-medium text-slate-900">{formatCurrency(lead.expected_value)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Follow-up Date</span>
                <span className="font-medium text-slate-900">{formatDate(lead.next_follow_up_date)}</span>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </section>
  );
}
