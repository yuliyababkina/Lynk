-- Lynk prototype backend schema
-- Run this once in the Supabase SQL editor (Project → SQL Editor → New query)
-- before running seed.sql.
--
-- Design notes:
--  * Tables mirror the TypeScript interfaces in src/types.ts closely, so the
--    data-access layer (src/lib/db.ts) can map rows straight onto existing
--    component props with almost no shape translation.
--  * Nested, read-mostly structures (contact lists, document history,
--    data-governance field diffs, catalogue line items/versions) are stored
--    as jsonb rather than normalized into their own tables — this is a
--    prototype for usability testing, not a production ledger, so we're
--    optimizing for "easy to seed and easy to read back", not 3NF purity.
--  * catalogue_suppliers is a real table (not jsonb) because "confirmed"
--    needs to be toggled per supplier/catalogue independently.
--  * Every table has permissive RLS ("anon full access") so the app can
--    read/write with just the public anon key — there is no login flow in
--    this prototype. DO NOT reuse these policies once real supplier data
--    (real IBANs, real contacts) goes into this project.

create extension if not exists pgcrypto;

-- ── Suppliers / Prospects ───────────────────────────────────────────────────
create table if not exists suppliers (
  id text primary key,
  name text not null,
  stage text not null check (stage in ('Prospect','Supplier')),
  -- Which work order system the company receives work orders through. An
  -- attribute, not a lifecycle stage. Mirrors WO_SYSTEMS in src/lib/wo-systems.ts.
  wo_system text not null default 'Unknown' check (wo_system in (
    'Enable (Yarowa)','SAP','Planon','IBM Maximo','Eptura (Archibus)','Infor EAM','Aareon',
    'Haufe iX-Haus','MRI Software','Yardi','Rimo R5 (Switzerland)','Other','None / manual','Unknown'
  )),
  trade text not null,
  region text not null,
  compliance text not null default '—',
  rating integer,
  open_tickets integer not null default 0,
  contacts jsonb not null default '[]'::jsonb,        -- Contact[]
  regions_served text[] not null default '{}',
  capabilities text[] not null default '{}',
  vat_id text,
  iban text,
  address text,
  last_active text,
  created_at timestamptz not null default now()
);

-- ── Supplier associates (ONE: Account → Associates) ─────────────────────────
-- `suppliers` is the Account level; the head office (is_hq, exactly one per
-- supplier) and its branches hold the company data. A null on a branch means
-- "inherited from the HQ". See supabase/migrations/2026-12-01_supplier_associates_and_relations.sql.
create table if not exists supplier_associates (
  id text primary key,
  supplier_id text not null references suppliers(id) on delete cascade,
  is_hq boolean not null default false,
  branch_name text,
  legal_name text,
  legal_form text,
  industry text,
  vat_id text,
  tax_number text,
  register_no text,
  register_court text,
  website text,
  street text,
  postcode text,
  city text,
  country text,
  phone text,
  email text,
  correspondence_language text,
  onboarding_status text,
  contacts jsonb,        -- {name, function, area, phone, extension, mobile, email, primary}[]
  bank_accounts jsonb,   -- {purpose, holder, iban, bic, bank_name, valid_from, valid_until, approval_status, approvals, approvals_required}[]
  services jsonb,        -- {marketplace (principal id), category, service, pricing_type, price, unit, available}[]
  regions jsonb,         -- {country, state, district, zip_codes}[]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists supplier_associates_supplier_id_idx on supplier_associates (supplier_id);
create unique index if not exists supplier_associates_one_hq_idx
  on supplier_associates (supplier_id) where is_hq;

-- ── Procurement users (who a task can be assigned to) ───────────────────────
-- Team is an attribute of the person: it groups people in the assignee picker
-- and backs the "My team" filter. Tasks are never assigned to a team.
-- See supabase/migrations/2026-11-19_add_ticket_assignees.sql.
create table if not exists users (
  id text primary key,
  name text not null,
  email text not null unique,
  team text not null,
  avatar_initials text not null,
  avatar_url text,                                     -- optional photo; initials otherwise
  principal_id text not null default 'principal_urban_habitat',  -- tenant the person works for
  created_at timestamptz not null default now()
);

-- ── Supplier relations (principal × supplier, owned by the principal) ───────
-- id is relationshipId() in src/lib/db.ts: `rel:<principalId>:<supplierId>`.
-- status_reason, owner_user_id, internal_note, group_companies and
-- business_partner_no are principal-internal: supplier portal code never
-- selects them. pending_count / changes_requested_count are the supplier-
-- visible counters on the portal's Principals page (demo values).
create table if not exists supplier_relations (
  id text primary key,
  principal_id text not null,
  supplier_id text not null references suppliers(id) on delete cascade,
  stage text not null default 'supplier' check (stage in ('prospect','supplier')),
  status text not null default 'Approved' check (status in ('Approved','Blocked','Inactive')),
  status_reason text,                                  -- legacy; the app writes category + comment
  status_reason_category text check (status_reason_category is null or status_reason_category in (
    'Quality issues','Compliance violation','Payment or fraud suspicion','Contract breach',
    'Missing document','Company holidays','Capacity limit','Other')),  -- SHARED with the supplier
  status_comment text,                                 -- INTERNAL, never shown to the supplier
  status_automatic boolean not null default false,     -- SHARED: system block, lifts itself
  status_until date,
  status_changed_by text,                              -- display name; 'System' for an automatic change
  status_changed_at timestamptz,
  role text check (role in ('Creditor','Debtor','Creditor & debtor')),
  business_partner_no text,
  owner_user_id text references users(id) on delete set null,
  segmentation text,
  premium boolean not null default false,
  internal_note text,
  group_companies jsonb not null default '[]'::jsonb,  -- {name, erp_system, role, creditor_no, debtor_no, status, status_reason, since}[]
  id_no_2 text,
  team_code text,
  erp_sync_status text check (erp_sync_status is null or erp_sync_status in ('synced','error','not-connected')),
  erp_synced_at timestamptz,
  sepa_mandates jsonb not null default '[]'::jsonb,      -- {company, reference, since, status}[]
  additional_fields jsonb not null default '[]'::jsonb,  -- principal-maintained {label, value, maintained_by}[]
  pending_count integer not null default 0,
  changes_requested_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (principal_id, supplier_id)
);

create index if not exists supplier_relations_supplier_id_idx on supplier_relations (supplier_id);

-- Portal-safe projection of supplier_relations (LYNK-114): only what the supplier may see.
create or replace view portal_supplier_relations
  with (security_invoker = true) as
select
  r.id,
  r.principal_id,
  r.supplier_id,
  r.stage,
  r.status,
  r.status_until,
  r.pending_count,
  r.changes_requested_count,
  r.status_reason_category,
  r.status_automatic,
  coalesce((
    select jsonb_agg(jsonb_build_object(
             'name', g->>'name',
             'reason_category', coalesce(g->>'status_reason_category', 'Other')))
      from jsonb_array_elements(case when jsonb_typeof(r.group_companies) = 'array'
                                     then r.group_companies else '[]'::jsonb end) g
     where g->>'status' = 'Blocked'
  ), '[]'::jsonb) as blocked_companies
from supplier_relations r;

grant select on portal_supplier_relations to anon, authenticated;

-- ── Task Queue tickets (the triage dashboard) ───────────────────────────────
create table if not exists tickets (
  id text primary key,
  title text not null,
  criticality text not null check (criticality in ('critical','high','medium','low')),
  entity_name text not null,
  entity_type text not null check (entity_type in ('Supplier','Prospect','Service Provider')),
  age_label text,
  primary_action text not null,
  source text not null,
  category text not null,
  target_id text,
  status text not null default 'To do' check (status in ('To do','In progress','Resolved')),
  resolved boolean not null default false,
  resolved_at timestamptz,
  assignee_id text references users(id) on delete set null,  -- one person or nobody
  principal_id text not null default 'principal_urban_habitat',  -- whose task
  created_at timestamptz not null default now()
);

create index if not exists tickets_assignee_id_idx on tickets (assignee_id);

-- ── Compliance documents ────────────────────────────────────────────────────
create table if not exists supplier_docs (
  id text primary key,
  supplier_id text references suppliers(id) on delete cascade,
  supplier_name text not null,
  trade text,
  document_name text not null,
  document_category text,
  expiry_date text,
  days_until_expiry integer,
  status text not null,
  auto_notified text,
  status_note text,
  renewal jsonb,                                       -- RenewalUpload | null
  history jsonb not null default '[]'::jsonb,           -- ComplianceEvent[]
  -- The actual attached file for the CURRENT valid version of this document
  -- (as opposed to `renewal`, which is a newly uploaded file still awaiting
  -- review). file_path is the Storage object path; file_url is the public
  -- URL the UI links to directly.
  file_path text,
  file_url text,
  document_type text,                                  -- Certificate / Licence / Insurance Policy / ...
  issuing_institution text,
  does_not_expire boolean not null default false,
  -- Document review (LYNK-114): who uploaded the file under review, the check
  -- result, and four-eyes approval (two different people). data_change_id is
  -- the data change the document backs (bank confirmation -> IBAN change).
  uploaded_by text,
  uploaded_at timestamptz,
  check_result text,
  requires_four_eyes boolean not null default false,
  first_approved_by text references users(id) on delete set null,
  first_approved_at timestamptz,
  data_change_id text,                                  -- fk added below data_governance_requests
  principal_id text not null default 'principal_urban_habitat'  -- whose requirement
);

-- ── Contracts ────────────────────────────────────────────────────────────────
create table if not exists contracts (
  id text primary key,
  supplier_name text not null,
  ref text,
  type text,
  annual_value numeric,
  end_date text,
  renewal_by text,
  notice_period text,
  time_left_label text,
  status text not null,
  renewal_sent_at text,                                 -- display date; set when a renewal contract goes out
  file_name text,                                       -- the signed PDF, shown on the contract row
  title text,                                           -- what the contract covers
  start_date text,                                      -- display date, first day of validity
  principal_id text not null default 'principal_urban_habitat'  -- whose contract
);

-- ── Master data governance (four-eyes approval) ─────────────────────────────
create table if not exists data_governance_requests (
  id text primary key,
  supplier_name text not null,
  category text,
  risk text,
  requested_by text,
  requested_at text,
  reason text,
  fields jsonb not null default '[]'::jsonb,            -- {label,before,after,sensitive}[]
  status text not null,
  approval_step integer not null default 1,
  endorsed_by text references users(id) on delete set null,  -- first review (four eyes)
  endorsed_at text,
  rejection_reason text
);

alter table supplier_docs drop constraint if exists supplier_docs_data_change_id_fkey;
alter table supplier_docs add constraint supplier_docs_data_change_id_fkey
  foreign key (data_change_id) references data_governance_requests(id) on delete set null;

-- ── Onboarding / prospect pipeline ──────────────────────────────────────────
create table if not exists onboarding_cases (
  id text primary key,
  company_name text not null,
  contact_name text,
  status text not null,
  days_no_response integer default 0,
  criticality text not null default 'low',
  -- Added for real magic-link invitations: the prospect's contact email and
  -- a unique, unguessable token embedded in the invite link
  -- (?invite=<invite_token>) so the app can resolve which case a click
  -- belongs to without requiring a login.
  email text,
  invite_token text,
  invited_at text,                                      -- display dates
  last_reminder_at text
);

create unique index if not exists onboarding_cases_invite_token_key
  on onboarding_cases (invite_token)
  where invite_token is not null;

-- ── Service catalogues ───────────────────────────────────────────────────────
create table if not exists catalogues (
  id text primary key,
  name text not null,
  trade text,
  region text,
  status text not null,
  version_label text,
  current_version text,
  awaiting_first_response boolean default false,
  valid_from text,
  valid_to text,
  response_model text,
  services jsonb not null default '[]'::jsonb,          -- CatalogueLine[]
  versions jsonb not null default '[]'::jsonb           -- CatalogueVersionEntry[]
);

create table if not exists catalogue_suppliers (
  id bigint generated always as identity primary key,
  catalogue_id text references catalogues(id) on delete cascade,
  supplier_ref text not null,
  name text not null,
  region text,
  confirmed boolean not null default false
);

-- ── Generic activity/audit log ───────────────────────────────────────────────
-- Every action taken in the app (resolve ticket, renewal decision, invite
-- sent, etc.) gets a row here in addition to its specific table update —
-- gives you one place to see "what happened during the test session."
create table if not exists activity_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor text not null default 'Sabine Müller',
  entity_name text,
  action text not null,
  detail text,
  -- Set when the entry belongs to one supplier's history (supplier profile).
  supplier_id text references suppliers(id) on delete set null,
  principal_id text,                                   -- whose relation history this is
  -- Timeline dot colour (status tokens); never derived from the text.
  tone text constraint activity_log_tone_check check (tone in ('critical','warning','success','medium','low')),
  kind text constraint activity_log_kind_check check (kind in ('status','document','data','system'))  -- Activity filter
);

create index if not exists activity_log_supplier_id_idx on activity_log (supplier_id, occurred_at desc);
create index if not exists activity_log_principal_supplier_idx on activity_log (principal_id, supplier_id, occurred_at desc);

-- ── Supplier notes (internal notes on one relation, LYNK-114) ───────────────
-- Principal-internal: supplier portal code never selects this table.
-- author_name is stored as written: an author can be another principal's
-- person or someone without a users row; author_user_id is set when known.
-- Soft delete: deleted_at set, the row stays for the activity history.
create table if not exists supplier_notes (
  id text primary key default gen_random_uuid()::text,
  relation_id text not null references supplier_relations(id) on delete cascade,
  author_user_id text references users(id) on delete set null,
  author_name text not null,
  body text not null,
  pinned boolean not null default false,
  attachments jsonb not null default '[]'::jsonb,       -- {name, file_url}[]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists supplier_notes_relation_idx on supplier_notes (relation_id, created_at desc);

-- ── Principal ↔ Supplier chat ────────────────────────────────────────────────
-- One flat conversation per principal–supplier relationship. relationship_id is
-- the derived key `rel:<principalId>:<supplierId>` (relationshipId() in
-- src/lib/db.ts) — the same value as supplier_relations.id. Plain text, not a
-- foreign key, so a conversation can start before its relation row exists.
-- Author company/person/role are denormalised at insert time on purpose: a
-- message records who said it *then*, so renaming someone later must not
-- rewrite history. See supabase/migrations/2026-10-08_add_chat.sql for the full
-- rationale and the production RLS this deliberately does not use.
create table if not exists chat_messages (
  id uuid primary key default gen_random_uuid(),
  relationship_id text not null,
  author_side text not null check (author_side in ('principal', 'supplier', 'system')),
  author_name text not null,
  author_company text not null,
  author_role text,
  body text not null,
  context_type text check (context_type in ('document', 'data-change', 'onboarding-case')),
  context_id text,
  context_label text,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_relationship_idx
  on chat_messages (relationship_id, created_at);

-- One row per (relationship, side). Unread = the other side's messages newer
-- than last_read_at; notified_at backs the one-email-per-unread-streak rule.
create table if not exists chat_reads (
  relationship_id text not null,
  side text not null check (side in ('principal', 'supplier')),
  last_read_at timestamptz not null default now(),
  notified_at timestamptz,
  primary key (relationship_id, side)
);

-- ── Row Level Security ───────────────────────────────────────────────────────
alter table suppliers enable row level security;
alter table supplier_associates enable row level security;
alter table supplier_relations enable row level security;
alter table users enable row level security;
alter table tickets enable row level security;
alter table supplier_docs enable row level security;
alter table contracts enable row level security;
alter table data_governance_requests enable row level security;
alter table onboarding_cases enable row level security;
alter table catalogues enable row level security;
alter table catalogue_suppliers enable row level security;
alter table activity_log enable row level security;
alter table supplier_notes enable row level security;
alter table chat_messages enable row level security;
alter table chat_reads enable row level security;

create policy "anon full access" on suppliers for all using (true) with check (true);
create policy "anon full access" on supplier_associates for all using (true) with check (true);
create policy "anon full access" on supplier_relations for all using (true) with check (true);
create policy "anon full access" on users for all using (true) with check (true);
create policy "anon full access" on tickets for all using (true) with check (true);
create policy "anon full access" on supplier_docs for all using (true) with check (true);
create policy "anon full access" on contracts for all using (true) with check (true);
create policy "anon full access" on data_governance_requests for all using (true) with check (true);
create policy "anon full access" on onboarding_cases for all using (true) with check (true);
create policy "anon full access" on catalogues for all using (true) with check (true);
create policy "anon full access" on catalogue_suppliers for all using (true) with check (true);
create policy "anon full access" on activity_log for all using (true) with check (true);
create policy "anon full access" on supplier_notes for all using (true) with check (true);
create policy "anon full access" on chat_messages for all using (true) with check (true);
create policy "anon full access" on chat_reads for all using (true) with check (true);

-- ── Backward-compatible column additions ────────────────────────────────────
-- Safe to re-run even if you already executed an earlier version of this file.
alter table supplier_docs add column if not exists file_path text;
alter table supplier_docs add column if not exists file_url text;
alter table onboarding_cases add column if not exists email text;
alter table onboarding_cases add column if not exists invite_token text;
alter table tickets add column if not exists assignee_id text references users(id) on delete set null;
alter table users add column if not exists avatar_url text;
alter table suppliers add column if not exists terms_accepted_at timestamptz;
alter table suppliers add column if not exists terms_version text;
alter table suppliers add column if not exists terms_accepted_by text;
alter table activity_log add column if not exists supplier_id text references suppliers(id) on delete set null;
alter table activity_log add column if not exists tone text check (tone in ('warning','success','danger','neutral'));
alter table activity_log add column if not exists principal_id text;
alter table activity_log add column if not exists kind text check (kind in ('status','document','data'));
alter table supplier_associates add column if not exists services jsonb;
alter table supplier_associates add column if not exists regions jsonb;
alter table supplier_relations add column if not exists status_changed_by text;
alter table supplier_relations add column if not exists status_changed_at timestamptz;

-- ── Storage bucket for attached documents (certificates, insurance, etc.) ───
-- Public bucket + anon insert, matching the "anon full access" approach above
-- — fine for a no-login prototype, not something to carry into production.
insert into storage.buckets (id, name, public)
values ('supplier-documents', 'supplier-documents', true)
on conflict (id) do nothing;

drop policy if exists "public read supplier documents" on storage.objects;
create policy "public read supplier documents"
  on storage.objects for select
  using (bucket_id = 'supplier-documents');

drop policy if exists "anon upload supplier documents" on storage.objects;
create policy "anon upload supplier documents"
  on storage.objects for insert
  with check (bucket_id = 'supplier-documents');
