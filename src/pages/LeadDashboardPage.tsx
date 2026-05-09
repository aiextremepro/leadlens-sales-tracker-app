import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { formatCurrency, formatDate } from "../lib/formatters";
import { isLeadStale, LEAD_PRIORITIES, LEAD_STATUSES } from "../lib/lead-utils";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import type { Lead, LeadPriority, LeadStatus } from "../types/database";
import { PriorityBadge, StatusBadge } from "../components/StatusBadge";
import { SummaryMetric } from "../components/SummaryMetric";

type NewLeadForm = {
  company_name: string;
  contact_name: string;
  email: string;
  phone: string;
  source: string;
};

const EMPTY_LEAD_FORM: NewLeadForm = {
  company_name: "",
  contact_name: "",
  email: "",
  phone: "",
  source: "",
};

export function LeadDashboardPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<LeadStatus | "all">("all");
  const [priorityFilter, setPriorityFilter] = useState<LeadPriority | "all">("all");
  const [search, setSearch] = useState("");
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [newLeadForm, setNewLeadForm] = useState<NewLeadForm>(EMPTY_LEAD_FORM);
  const [savingLead, setSavingLead] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    void loadLeads();
  }, []);

  async function loadLeads() {
    if (!supabase) {
      setLoading(false);
      setError("Supabase environment variables are missing.");
      return;
    }

    setLoading(true);
    setError(null);

    const { data, error: fetchError } = await supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError(fetchError.message);
      setLeads([]);
    } else {
      setLeads(data ?? []);
    }

    setLoading(false);
  }

  async function handleCreateLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      return;
    }

    setSavingLead(true);
    setError(null);

    const { data, error: insertError } = await supabase
      .from("leads")
      .insert({
        company_name: newLeadForm.company_name,
        contact_name: newLeadForm.contact_name,
        email: newLeadForm.email || null,
        phone: newLeadForm.phone || null,
        source: newLeadForm.source || null,
        status: "new",
        priority: "medium",
        expected_value: 0,
      })
      .select("id")
      .single();

    if (insertError) {
      setError(insertError.message);
      setSavingLead(false);
      return;
    }

    await supabase.from("lead_activities").insert({
      lead_id: data.id,
      activity_type: "lead_created",
      activity_meta: { source: newLeadForm.source || null },
    });

    setNewLeadForm(EMPTY_LEAD_FORM);
    setNewLeadOpen(false);
    setSavingLead(false);
    await loadLeads();
  }

  async function handleSeedData() {
    if (!supabase) {
      return;
    }

    setSeeding(true);
    setError(null);

    const { error: seedError } = await supabase.rpc("seed_leadlens_demo");
    if (seedError) {
      setError(seedError.message);
    } else {
      await loadLeads();
    }

    setSeeding(false);
  }

  const filteredLeads = useMemo(() => {
    const query = search.trim().toLowerCase();

    return leads.filter((lead) => {
      const matchesStatus = statusFilter === "all" || lead.status === statusFilter;
      const matchesPriority = priorityFilter === "all" || lead.priority === priorityFilter;
      const matchesSearch =
        !query ||
        lead.company_name.toLowerCase().includes(query) ||
        lead.contact_name.toLowerCase().includes(query);

      return matchesStatus && matchesPriority && matchesSearch;
    });
  }, [leads, priorityFilter, search, statusFilter]);

  const summary = useMemo(() => {
    const qualifiedCount = leads.filter((lead) => lead.status === "qualified").length;
    const pipelineValue = leads
      .filter((lead) => lead.status !== "won" && lead.status !== "lost")
      .reduce((sum, lead) => sum + lead.expected_value, 0);
    const staleCount = leads.filter(isLeadStale).length;

    return {
      total: leads.length,
      qualified: qualifiedCount,
      pipelineValue,
      stale: staleCount,
    };
  }, [leads]);

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Lead Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track active enquiries, prioritize follow-ups, and monitor pipeline health.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setNewLeadOpen((prev) => !prev)}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            New Lead
          </button>
          <button
            type="button"
            onClick={handleSeedData}
            disabled={!isSupabaseConfigured || seeding}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {seeding ? "Seeding..." : "Seed Demo Data"}
          </button>
        </div>
      </div>

      {newLeadOpen && (
        <form
          onSubmit={handleCreateLead}
          className="grid gap-4 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-2"
        >
          <input
            required
            value={newLeadForm.company_name}
            onChange={(event) =>
              setNewLeadForm((prev) => ({ ...prev, company_name: event.target.value }))
            }
            placeholder="Company name"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none ring-indigo-300 focus:ring"
          />
          <input
            required
            value={newLeadForm.contact_name}
            onChange={(event) =>
              setNewLeadForm((prev) => ({ ...prev, contact_name: event.target.value }))
            }
            placeholder="Contact name"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none ring-indigo-300 focus:ring"
          />
          <input
            value={newLeadForm.email}
            onChange={(event) => setNewLeadForm((prev) => ({ ...prev, email: event.target.value }))}
            placeholder="Email"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none ring-indigo-300 focus:ring"
          />
          <input
            value={newLeadForm.phone}
            onChange={(event) => setNewLeadForm((prev) => ({ ...prev, phone: event.target.value }))}
            placeholder="Phone"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none ring-indigo-300 focus:ring"
          />
          <input
            value={newLeadForm.source}
            onChange={(event) => setNewLeadForm((prev) => ({ ...prev, source: event.target.value }))}
            placeholder="Source (e.g. Website, Referral)"
            className="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none ring-indigo-300 focus:ring md:col-span-2"
          />
          <div className="md:col-span-2 flex items-center gap-2">
            <button
              type="submit"
              disabled={savingLead}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {savingLead ? "Saving..." : "Create Lead"}
            </button>
            <button
              type="button"
              onClick={() => setNewLeadOpen(false)}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {!isSupabaseConfigured && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to run with live Supabase data.
        </p>
      )}

      {error && <p className="text-sm text-rose-700">{error}</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryMetric label="Total Leads" value={`${summary.total}`} />
        <SummaryMetric label="Qualified Leads" value={`${summary.qualified}`} />
        <SummaryMetric label="Total Pipeline Value" value={formatCurrency(summary.pipelineValue)} />
        <SummaryMetric label="Stale Leads" value={`${summary.stale}`} />
      </div>

      <div className="flex flex-wrap gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search company or contact"
          className="min-w-56 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none ring-indigo-300 focus:ring"
        />
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as LeadStatus | "all")}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="all">All statuses</option>
          {LEAD_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(event) => setPriorityFilter(event.target.value as LeadPriority | "all")}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="all">All priorities</option>
          {LEAD_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Expected Value</th>
                <th className="px-4 py-3">Last Contacted</th>
                <th className="px-4 py-3">Next Follow-up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td className="px-4 py-5 text-slate-500" colSpan={9}>
                    Loading leads...
                  </td>
                </tr>
              )}

              {!loading && filteredLeads.length === 0 && (
                <tr>
                  <td className="px-4 py-5 text-slate-500" colSpan={9}>
                    No leads found for the current filters.
                  </td>
                </tr>
              )}

              {!loading &&
                filteredLeads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      <Link to={`/leads/${lead.id}`} className="hover:underline">
                        {lead.company_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{lead.contact_name}</td>
                    <td className="px-4 py-3 text-slate-600">{lead.email || "-"}</td>
                    <td className="px-4 py-3 text-slate-600">{lead.phone || "-"}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={lead.status} />
                    </td>
                    <td className="px-4 py-3">
                      <PriorityBadge priority={lead.priority} />
                    </td>
                    <td className="px-4 py-3">{formatCurrency(lead.expected_value)}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(lead.last_contacted_at)}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(lead.next_follow_up_date)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
