create extension if not exists pgcrypto;

drop table if exists public.lead_activities;
drop table if exists public.lead_notes;
drop table if exists public.leads;

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_name text not null,
  email text,
  phone text,
  status text not null check (status in ('new', 'contacted', 'qualified', 'won', 'lost')),
  priority text not null check (priority in ('low', 'medium', 'high')),
  source text,
  expected_value numeric(12,2) not null default 0,
  last_contacted_at timestamptz,
  next_follow_up_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.lead_notes (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  note_text text not null,
  note_type text not null default 'general',
  created_at timestamptz not null default now()
);

create table public.lead_activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  activity_type text not null,
  activity_meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index leads_status_idx on public.leads(status);
create index leads_priority_idx on public.leads(priority);
create index leads_last_contacted_idx on public.leads(last_contacted_at);
create index leads_next_follow_up_idx on public.leads(next_follow_up_date);
create index leads_company_name_idx on public.leads(lower(company_name));
create index leads_contact_name_idx on public.leads(lower(contact_name));
create index lead_notes_lead_id_created_at_idx on public.lead_notes(lead_id, created_at desc);
create index lead_activities_lead_id_created_at_idx on public.lead_activities(lead_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_set_leads_updated_at
before update on public.leads
for each row
execute function public.set_updated_at();

create or replace view public.stale_leads as
select l.*
from public.leads l
where l.status not in ('won', 'lost')
  and (
    l.last_contacted_at is null
    or l.last_contacted_at < now() - interval '7 days'
  );

create or replace view public.pipeline_summary_by_status as
select
  l.status,
  count(*)::int as lead_count,
  coalesce(sum(l.expected_value), 0)::numeric(12,2) as total_expected_value
from public.leads l
group by l.status
order by l.status;

create or replace function public.seed_leadlens_demo()
returns void
language plpgsql
as $$
begin
  truncate table public.lead_activities, public.lead_notes, public.leads;

  insert into public.leads (
    id, company_name, contact_name, email, phone, status, priority, source,
    expected_value, last_contacted_at, next_follow_up_date, created_at
  ) values
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a001', 'Northstar Logistics', 'Maya Patel', 'maya.patel@northstarlogistics.com', '(312) 555-0142', 'new', 'high', 'Website', 48000, null, current_date + 2, now() - interval '2 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a002', 'BlueHarbor Retail Group', 'Connor Reeves', 'connor.reeves@blueharborretail.com', '(415) 555-0118', 'contacted', 'medium', 'Referral', 22000, now() - interval '3 days', current_date + 4, now() - interval '18 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a003', 'Greenline Facilities', 'Daniela Santos', 'daniela.santos@greenlinefacilities.com', '(646) 555-0189', 'qualified', 'high', 'Outbound', 76000, now() - interval '1 day', current_date + 3, now() - interval '28 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a004', 'Summit Peak Manufacturing', 'Evan Brooks', 'evan.brooks@summitpeakmfg.com', '(303) 555-0163', 'won', 'high', 'Partner', 125000, now() - interval '2 days', null, now() - interval '60 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a005', 'Cedar Grove Clinics', 'Priya Shah', 'priya.shah@cedargroveclinics.com', '(206) 555-0196', 'lost', 'medium', 'Website', 38000, now() - interval '16 days', null, now() - interval '44 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a006', 'Monarch Legal Partners', 'Graham Ellis', 'graham.ellis@monarchlegal.com', '(617) 555-0130', 'contacted', 'low', 'Referral', 12000, now() - interval '11 days', current_date + 1, now() - interval '24 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a007', 'Westfield Security Services', 'Alyssa Monroe', 'alyssa.monroe@westfieldsecurity.com', '(404) 555-0129', 'new', 'medium', 'Conference', 29000, null, current_date + 5, now() - interval '8 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a008', 'Pioneer Learning Systems', 'Nolan Kim', 'nolan.kim@pioneerlearning.com', '(512) 555-0157', 'qualified', 'high', 'Website', 54000, now() - interval '5 days', current_date + 2, now() - interval '31 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a009', 'Harborview Construction', 'Lena Fischer', 'lena.fischer@harborviewconstruction.com', '(718) 555-0177', 'contacted', 'high', 'Outbound', 68000, now() - interval '9 days', current_date + 1, now() - interval '17 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a010', 'Silverline Foods', 'Marcelo Gomez', 'marcelo.gomez@silverlinefoods.com', '(713) 555-0103', 'new', 'low', 'Website', 15000, null, current_date + 7, now() - interval '4 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a011', 'Oakwell Property Management', 'Hannah Price', 'hannah.price@oakwellpm.com', '(602) 555-0125', 'qualified', 'medium', 'Referral', 47000, now() - interval '2 days', current_date + 4, now() - interval '22 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a012', 'PrimePath HR Consulting', 'Ibrahim Noor', 'ibrahim.noor@primepathhr.com', '(214) 555-0182', 'contacted', 'medium', 'Outbound', 26000, now() - interval '13 days', current_date + 2, now() - interval '36 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a013', 'Atlas Field Services', 'Ruby Chen', 'ruby.chen@atlasfieldservices.com', '(480) 555-0164', 'new', 'high', 'Conference', 63000, null, current_date + 6, now() - interval '3 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a014', 'BrightSpan Energy', 'Tomas Ward', 'tomas.ward@brightspanenergy.com', '(801) 555-0190', 'contacted', 'high', 'Partner', 91000, now() - interval '4 days', current_date + 3, now() - interval '25 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a015', 'Apex Dental Network', 'Sofia Ramirez', 'sofia.ramirez@apexdentalnetwork.com', '(305) 555-0138', 'lost', 'low', 'Website', 18000, now() - interval '21 days', null, now() - interval '49 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a016', 'Clearwater Marine Supply', 'Jonas Meyer', 'jonas.meyer@clearwatermarine.com', '(727) 555-0152', 'won', 'medium', 'Referral', 84000, now() - interval '6 days', null, now() - interval '66 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a017', 'Metroline Hospitality', 'Amelia Stone', 'amelia.stone@metrolinehospitality.com', '(212) 555-0168', 'qualified', 'high', 'Outbound', 71000, now() - interval '3 days', current_date + 2, now() - interval '29 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a018', 'Vertex BioLabs', 'Caleb Wright', 'caleb.wright@vertexbiolabs.com', '(919) 555-0145', 'contacted', 'medium', 'Website', 34000, now() - interval '8 days', current_date + 5, now() - interval '19 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a019', 'Ironclad Fleet Services', 'Natalie Dunn', 'natalie.dunn@ironcladfleet.com', '(816) 555-0179', 'new', 'medium', 'Referral', 28000, null, current_date + 8, now() - interval '6 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a020', 'Elmbridge Accounting', 'Victor Hall', 'victor.hall@elmbridgeaccounting.com', '(513) 555-0108', 'qualified', 'low', 'Outbound', 19500, now() - interval '12 days', current_date + 1, now() - interval '27 days');

  insert into public.lead_notes (lead_id, note_text, note_type, created_at) values
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a002', 'Initial discovery call completed. Need proposal for 3 locations.', 'call', now() - interval '3 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a003', 'Met operations lead and confirmed implementation timeline for Q3.', 'meeting', now() - interval '1 day'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a003', 'Sent pricing tiers and security documentation.', 'email', now() - interval '8 hours'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a004', 'Procurement approved final contract terms.', 'general', now() - interval '4 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a005', 'Budget frozen for this quarter. Revisit in 6 months.', 'call', now() - interval '16 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a006', 'No response to last email. Follow up tomorrow.', 'email', now() - interval '11 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a008', 'Technical validation call went well.', 'call', now() - interval '5 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a009', 'Requested references from similar construction clients.', 'email', now() - interval '9 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a011', 'Finance team asked for annual billing option.', 'meeting', now() - interval '2 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a012', 'Contact switched to new operations manager.', 'general', now() - interval '13 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a014', 'Pilot scope approved for first two sites.', 'meeting', now() - interval '4 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a016', 'Closed-won onboarding kickoff booked.', 'general', now() - interval '5 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a017', 'Legal requested data retention addendum.', 'email', now() - interval '3 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a018', 'Customer asked about integration with CRM.', 'call', now() - interval '8 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a020', 'No decision maker available this week. Rescheduled.', 'call', now() - interval '12 days');

  insert into public.lead_activities (lead_id, activity_type, activity_meta, created_at)
  select
    lead_id,
    'note_added',
    jsonb_build_object('note_type', note_type),
    created_at
  from public.lead_notes;

  insert into public.lead_activities (lead_id, activity_type, activity_meta, created_at) values
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a004', 'status_changed', '{"status":"won"}', now() - interval '5 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a005', 'status_changed', '{"status":"lost"}', now() - interval '16 days'),
    ('8b0f5de5-7ce9-4fb5-a5f0-58f0d0f5a016', 'status_changed', '{"status":"won"}', now() - interval '6 days');
end;
$$;
