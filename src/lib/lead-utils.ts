import type { Lead, LeadPriority, LeadStatus } from "../types/database";

export const LEAD_STATUSES: LeadStatus[] = ["new", "contacted", "qualified", "won", "lost"];
export const LEAD_PRIORITIES: LeadPriority[] = ["low", "medium", "high"];

export function isLeadStale(lead: Lead) {
  if (lead.status === "won" || lead.status === "lost") {
    return false;
  }

  if (!lead.last_contacted_at) {
    return true;
  }

  const lastContact = new Date(lead.last_contacted_at).getTime();
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return lastContact < sevenDaysAgo;
}

export function statusLabel(status: LeadStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function priorityLabel(priority: LeadPriority) {
  return priority.charAt(0).toUpperCase() + priority.slice(1);
}
