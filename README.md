# LeadLens

LeadLens is a focused demo app for showcasing Postgres + MCP workflows with Supabase.

The product surface is intentionally small (2 pages), while the database model is designed for useful SQL demos: joins, stale lead detection, pipeline reporting, updates, and note/activity tracking.

## Tech Stack

- React 19 + TypeScript + Vite
- Tailwind CSS
- Supabase JavaScript client
- Hosted Postgres via Supabase

## Project Structure

```text
.
|- .env.example
|- README.md
|- supabase/
|  |- migrations/
|  |  |- 001_leadlens_schema.sql
|  |- seed.sql
|- src/
|  |- App.tsx
|  |- index.css
|  |- main.tsx
|  |- vite-env.d.ts
|  |- components/
|  |  |- AppShell.tsx
|  |  |- StatusBadge.tsx
|  |  |- SummaryMetric.tsx
|  |- lib/
|  |  |- formatters.ts
|  |  |- lead-utils.ts
|  |  |- supabase.ts
|  |- pages/
|  |  |- LeadDashboardPage.tsx
|  |  |- LeadDetailPage.tsx
|  |- types/
|  |  |- database.ts
|  |- utils/
|     |- cn.ts
|- ...vite/ts config files
```

## Setup Steps

1. Create a Supabase project.
2. Copy `.env.example` to `.env` and fill values:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. In Supabase SQL Editor, run `supabase/migrations/001_leadlens_schema.sql`.
4. Seed demo records by running `supabase/seed.sql`.
5. Install dependencies and run locally:

```bash
npm install
npm run dev
```

6. Open `http://localhost:5173`.

## How To Create Tables

Run the migration SQL file in order:

1. `supabase/migrations/001_leadlens_schema.sql`

This creates:

- `leads`
- `lead_notes`
- `lead_activities`
- indexes for filtering/searching
- `stale_leads` view
- `pipeline_summary_by_status` view
- `seed_leadlens_demo()` helper function

## How To Seed Demo Data

Use either option:

1. SQL Editor: run `supabase/seed.sql`
2. App button: click `Seed Demo Data` in the dashboard

Seed data includes:

- 20 realistic leads
- mixed status and priority distributions
- varied contact/follow-up timestamps
- multiple notes across several leads
- activity history rows

## App Pages

1. Lead Dashboard (`/`)
   - Summary metrics: total leads, qualified leads, total pipeline value, stale leads
   - Filters: status, priority, company/contact search
   - Table view of all required lead fields
   - New Lead action
   - Seed Demo Data action

2. Lead Detail (`/leads/:id`)
   - Full lead/company/contact information
   - Notes timeline
   - Editable fields: status, priority, expected value, next follow-up date
   - Add note form
   - Quick actions: Mark Qualified, Mark Won, Mark Lost

## Demo Steps

1. Open dashboard and click `Seed Demo Data`.
2. Validate metric changes (especially stale leads and pipeline total).
3. Filter by `qualified` + `high` to show focused pipeline.
4. Search by company name to narrow quickly.
5. Open a lead detail from the table.
6. Update expected value and next follow-up date.
7. Add a note and save.
8. Use Mark Won or Mark Lost and return to dashboard to confirm summary impact.

## MCP Demo Scenarios

### Natural-Language Prompts (15+)

1. Show all stale leads and include days since last contact.
2. What is the total pipeline value by status?
3. Find leads not contacted in the last 7 days.
4. List companies with more than one note.
5. Add a follow-up note for Northstar Logistics saying we sent pricing.
6. Move BlueHarbor Retail Group to qualified and set expected value to 35000.
7. Which high-priority leads have follow-up dates in the next 3 days?
8. Show win rate based on won vs lost leads.
9. Give me the top 5 leads by expected value that are still open.
10. Which lead sources produce the most qualified leads?
11. Show leads created in the last 30 days with no notes yet.
12. For each status, show count, average expected value, and total expected value.
13. Create a report of leads where next follow-up date is overdue.
14. Insert a new lead for Redwood Medical Supply with medium priority.
15. Explain the join between leads and lead_notes in plain English.
16. Create a view for high-priority stale leads.
17. Compare average deal size between won and lost leads.
18. Find contacts missing email or phone so the sales team can enrich data.

### Sample SQL Queries (10)

1.
```sql
select id, company_name, status, last_contacted_at
from public.stale_leads
order by last_contacted_at nulls first;
```

2.
```sql
select *
from public.pipeline_summary_by_status;
```

3.
```sql
select
  l.company_name,
  l.contact_name,
  count(n.id) as note_count
from public.leads l
join public.lead_notes n on n.lead_id = l.id
group by l.id, l.company_name, l.contact_name
having count(n.id) > 1
order by note_count desc;
```

4.
```sql
select
  status,
  count(*) as lead_count,
  sum(expected_value) as total_value,
  avg(expected_value) as avg_value
from public.leads
group by status
order by total_value desc;
```

5.
```sql
select
  company_name,
  expected_value,
  priority
from public.leads
where status not in ('won', 'lost')
order by expected_value desc
limit 5;
```

6.
```sql
update public.leads
set status = 'qualified',
    expected_value = 35000
where company_name = 'BlueHarbor Retail Group';
```

7.
```sql
insert into public.lead_notes (lead_id, note_text, note_type)
select id, 'Sent revised proposal and implementation plan.', 'email'
from public.leads
where company_name = 'Greenline Facilities';
```

8.
```sql
select
  source,
  count(*) filter (where status = 'qualified') as qualified_count,
  count(*) as total_leads
from public.leads
group by source
order by qualified_count desc;
```

9.
```sql
select
  l.company_name,
  l.next_follow_up_date,
  l.status
from public.leads l
where l.status not in ('won', 'lost')
  and l.next_follow_up_date < current_date
order by l.next_follow_up_date;
```

10.
```sql
create or replace view public.high_priority_stale_leads as
select *
from public.stale_leads
where priority = 'high';
```

## Why This Schema Works Well For MCP Demos

- It is small enough to inspect quickly, but still relational (`leads` + `lead_notes` + `lead_activities`).
- It supports realistic business questions that require joins, filters, and aggregates.
- It includes timestamps and lifecycle fields for stale logic and follow-up workflows.
- It provides two useful starter views (`stale_leads`, `pipeline_summary_by_status`) for teaching query abstraction.
- Seed data is intentionally varied, so SQL analysis outputs are meaningful during demos.
