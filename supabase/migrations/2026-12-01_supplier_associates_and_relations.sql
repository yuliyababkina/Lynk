-- LYNK-122 — Supplier data from the database for all roles.
--
-- Mirrors ONE's Account → Associates structure, plus the principal's own view of
-- each supplier:
--
--   suppliers            Account level. Unchanged: vat_id / iban / address /
--                        contacts are still read by other screens and are kept in
--                        sync by the app until they are dropped (later ticket).
--   supplier_associates  Head office (is_hq) + branches. A null on a branch means
--                        "inherited from the HQ".
--   supplier_relations   Principal × supplier, owned by the principal. id is
--                        relationshipId() in src/lib/db.ts: `rel:<principal>:<supplier>`.
--                        status_reason, owner_user_id, internal_note,
--                        group_companies and business_partner_no are principal-
--                        internal: supplier portal code never selects them.
--   activity_log         + supplier_id and tone, so a supplier profile can show
--                        its own history instead of a hard-coded list.
--
-- Data:
--   * one HQ associate backfilled per existing supplier (name / vat_id / address /
--     contacts / iban), and one Urban Habitat relation per existing supplier;
--   * the two portal companies — EuroBau Components (Martin Weber) and Yilmaz
--     Elektrotechnik (Mehmet Yilmaz) — as suppliers + associates + relations, with
--     the values that were hard-coded in src/pages/portal/portal-data.ts and
--     src/data.ts, so the portal looks exactly as before;
--   * BauParts GmbH in full from LYNK-114-supplier-profile-example-BauParts.xlsx
--     ("Urbania Group" → Urban Habitat, "Nordwohn AG" → principal_nordwohn).
--
-- Run in the Supabase SQL editor (Project → SQL Editor → New query).
-- Safe to re-run: every statement is guarded, and the seeded rows are upserts.
-- Same permissive "anon full access" RLS as every other table in this prototype
-- — NOT for real supplier data.

-- ── supplier_associates ─────────────────────────────────────────────────────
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
  -- {name, function, area, phone, extension, mobile, email, primary}[]
  contacts jsonb,
  -- {purpose, holder, iban, bic, bank_name, valid_from, valid_until, approval_status}[]
  bank_accounts jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists supplier_associates_supplier_id_idx on supplier_associates (supplier_id);
-- Exactly one head office per supplier.
create unique index if not exists supplier_associates_one_hq_idx
  on supplier_associates (supplier_id) where is_hq;

-- ── supplier_relations ──────────────────────────────────────────────────────
create table if not exists supplier_relations (
  id text primary key,                                   -- relationshipId(principal, supplier)
  principal_id text not null,
  supplier_id text not null references suppliers(id) on delete cascade,
  stage text not null default 'supplier' check (stage in ('prospect','supplier')),
  status text not null default 'Approved' check (status in ('Approved','Blocked','Inactive')),
  status_reason text,                                    -- internal
  status_until date,
  role text check (role in ('Creditor','Debtor','Creditor & debtor')),
  business_partner_no text,                              -- internal
  owner_user_id text references users(id) on delete set null,  -- internal
  segmentation text,
  premium boolean not null default false,
  internal_note text,                                    -- internal
  -- {name, erp_system, role, creditor_no, debtor_no, status, status_reason, since}[] — internal
  group_companies jsonb not null default '[]'::jsonb,
  -- Supplier-visible counters on the portal's Principals page (open items /
  -- changes requested by this principal). Demo values, not derived.
  pending_count integer not null default 0,
  changes_requested_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (principal_id, supplier_id)
);

create index if not exists supplier_relations_supplier_id_idx on supplier_relations (supplier_id);

-- ── activity_log: per-supplier history ──────────────────────────────────────
alter table activity_log add column if not exists supplier_id text references suppliers(id) on delete set null;
alter table activity_log add column if not exists tone text
  check (tone in ('warning','success','danger','neutral'));
create index if not exists activity_log_supplier_id_idx on activity_log (supplier_id, occurred_at desc);

-- Terms columns come from 2026-07-31_add_terms_acceptance.sql; repeated here so
-- the inserts below never fail on a project where that one was skipped.
alter table suppliers add column if not exists terms_accepted_at timestamptz;
alter table suppliers add column if not exists terms_version text;
alter table suppliers add column if not exists terms_accepted_by text;

-- ── RLS ─────────────────────────────────────────────────────────────────────
alter table supplier_associates enable row level security;
alter table supplier_relations enable row level security;
-- Created only when missing (no DROP, so the SQL Editor's destructive-query
-- prompt never appears).
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'supplier_associates' and policyname = 'anon full access') then
    create policy "anon full access" on supplier_associates for all using (true) with check (true);
  end if;
  if not exists (select 1 from pg_policies where tablename = 'supplier_relations' and policyname = 'anon full access') then
    create policy "anon full access" on supplier_relations for all using (true) with check (true);
  end if;
end $$;

-- ── Portal companies as suppliers rows ──────────────────────────────────────
-- Terms are recorded as accepted for both: neither company hit the terms gate
-- before (they had no suppliers row), so this keeps both flows as they were.
insert into suppliers (id, name, stage, trade, region, compliance, rating, open_tickets, contacts,
                       regions_served, capabilities, vat_id, iban, address, last_active,
                       terms_accepted_at, terms_version, terms_accepted_by) values
('supplier_martin_weber', 'EuroBau Components GmbH', 'Supplier', 'Building Components', 'Berlin',
  'Action Required', null, 0,
  '[{"name":"Martin Weber","role":"Supplier Manager","email":"martin.weber@eurobau-components.de","phone":"","primary":true}]',
  '{Berlin}', '{}', 'DE 118 204 771', 'DE89 3704 0044 0532 0130 00',
  'Industriestraße 42, 10115 Berlin, Germany', '2 hours ago',
  now(), '1.0', 'Martin Weber'),
('supplier_mehmet_yilmaz', 'Yilmaz Elektrotechnik GmbH', 'Prospect', 'Electrical', 'NRW',
  '—', null, 0, '[]',
  '{NRW}', '{}', 'DE 294 817 532', 'DE89 3704 0044 0532 0130 00',
  'Mülheimer Straße 62, 47057 Duisburg, Germany', 'Today',
  now(), '1.0', 'Mehmet Yilmaz')
on conflict (id) do nothing;

-- ── Backfill: one HQ associate per supplier ─────────────────────────────────
-- Address strings are "Street, ZIP City" or "Street, ZIP City, Country".
insert into supplier_associates (id, supplier_id, is_hq, legal_name, vat_id, street, postcode, city,
                                 country, contacts, bank_accounts)
select
  s.id || '-hq',
  s.id,
  true,
  s.name,
  s.vat_id,
  nullif(trim(split_part(s.address, ',', 1)), ''),
  substring(a.rest from '^\d{4,5}'),
  nullif(trim(regexp_replace(a.rest, '^\d{4,5}\s*', '')), ''),
  case when s.address is null then null
       else coalesce(nullif(trim(split_part(s.address, ',', 3)), ''), 'Germany') end,
  coalesce((
    select jsonb_agg(jsonb_build_object(
      'name', c->>'name',
      'function', c->>'role',
      'area', null,
      'phone', nullif(c->>'phone', ''),
      'extension', null,
      'mobile', null,
      'email', nullif(c->>'email', ''),
      'primary', coalesce((c->>'primary')::boolean, false)))
    from jsonb_array_elements(s.contacts) c
  ), '[]'::jsonb),
  case when s.iban is null then '[]'::jsonb
       else jsonb_build_array(jsonb_build_object(
         'purpose', 'Payout', 'holder', s.name, 'iban', s.iban, 'bic', null, 'bank_name', null,
         'valid_from', null, 'valid_until', null, 'approval_status', 'Approved')) end
from suppliers s
cross join lateral (select trim(split_part(coalesce(s.address, ''), ',', 2)) as rest) a
where not exists (select 1 from supplier_associates x where x.supplier_id = s.id and x.is_hq)
on conflict (id) do nothing;

-- ── Portal companies: HQ associates (values from portal-data.ts) ────────────
insert into supplier_associates (id, supplier_id, is_hq, branch_name, legal_name, legal_form, vat_id,
                                 register_no, website, street, postcode, city, country,
                                 onboarding_status, contacts, bank_accounts) values
('supplier_martin_weber-hq', 'supplier_martin_weber', true, 'Berlin', 'EuroBau Components GmbH', 'GmbH',
  'DE 118 204 771', 'HRB 118204', 'www.eurobau-components.de',
  'Industriestraße 42', '10115', 'Berlin', 'Germany', 'Completed',
  '[{"name":"Martin Weber","function":"Supplier Manager","area":null,"phone":null,"extension":null,"mobile":null,"email":"martin.weber@eurobau-components.de","primary":true}]',
  '[{"purpose":"Payout","holder":"EuroBau Components GmbH","iban":"DE89 3704 0044 0532 0130 00","bic":"COBADEHHXXX","bank_name":"Commerzbank AG","valid_from":null,"valid_until":null,"approval_status":"Approved"}]'),
('supplier_mehmet_yilmaz-hq', 'supplier_mehmet_yilmaz', true, 'Cologne', 'Yilmaz Elektrotechnik GmbH', 'GmbH',
  'DE 294 817 532', 'HRB 214839', 'www.yilmaz-elektrotechnik.de',
  'Mülheimer Straße 62', '47057', 'Duisburg', 'Germany', 'In progress',
  '[]',
  '[{"purpose":"Payout","holder":"Yilmaz Elektrotechnik GmbH","iban":"DE89 3704 0044 0532 0130 00","bic":"COBADEFFXXX","bank_name":"Commerzbank AG","valid_from":null,"valid_until":null,"approval_status":"Approved"}]')
on conflict (id) do update set
  branch_name = excluded.branch_name, legal_name = excluded.legal_name, legal_form = excluded.legal_form,
  vat_id = excluded.vat_id, register_no = excluded.register_no, website = excluded.website,
  street = excluded.street, postcode = excluded.postcode, city = excluded.city, country = excluded.country,
  onboarding_status = excluded.onboarding_status, contacts = excluded.contacts,
  bank_accounts = excluded.bank_accounts, updated_at = now();

-- ── BauParts GmbH: HQ München + branches Augsburg and Stuttgart ─────────────
-- From the workbook's Associates / Contacts / BankAccounts sheets. Branch fields
-- marked "(inherited from HQ)" there are null here.
insert into supplier_associates (id, supplier_id, is_hq, branch_name, legal_name, legal_form, industry,
                                 vat_id, tax_number, register_no, register_court, website,
                                 street, postcode, city, country, phone, email,
                                 correspondence_language, onboarding_status, contacts, bank_accounts) values
('bauparts-hq', 'bauparts', true, 'München', 'BauParts GmbH', 'GmbH', 'Construction · Scaffolding',
  'DE289347821', '143/567/89012', 'HRB 187634', 'Munich Local Court', 'bauparts.de',
  'Industriestraße 44', '80807', 'München', 'Germany', '+49 89 4521 3000', 'info@bauparts.de',
  'German', 'Completed',
  '[{"name":"Laura Heinz","function":"Procurement Lead","area":"Orders & dispatch","phone":"+49 89 4521 3300","extension":"3300","mobile":"+49 171 452 1330","email":"laura.heinz@bauparts.de","primary":true},
    {"name":"Klaus Bauer","function":"Finance Director","area":"Accounting","phone":"+49 89 4521 3310","extension":"3310","mobile":null,"email":"k.bauer@bauparts-gmbh.de","primary":false},
    {"name":"Michael Wolf","function":"Managing Director","area":"Management","phone":"+49 89 4521 3301","extension":"3301","mobile":"+49 171 452 1301","email":"m.wolf@bauparts.de","primary":false},
    {"name":"Emergency hotline","function":"24/7 dispatch","area":"Emergency","phone":"+49 89 4521 3999","extension":null,"mobile":null,"email":"notdienst@bauparts.de","primary":false},
    {"name":"Sandra Kraus","function":"Contract Manager","area":"Contracts","phone":"+49 89 4521 3320","extension":"3320","mobile":null,"email":"s.kraus@bauparts.de","primary":false},
    {"name":"Jens Vogt","function":"Lawyer (external)","area":"Legal","phone":"+49 89 220 1180","extension":null,"mobile":null,"email":"vogt@kanzlei-vogt.de","primary":false}]',
  '[{"purpose":"Payout","holder":"BauParts GmbH","iban":"DE44 7002 0270 0012 3130 00","bic":"HYVEDEMMXXX","bank_name":"UniCredit Bank","valid_from":"2021-03-01","valid_until":"2026-11-30","approval_status":"Approved"},
    {"purpose":"Payout","holder":"BauParts GmbH","iban":"DE21 7004 0041 0222 4410 00","bic":"COBADEFFXXX","bank_name":"Commerzbank","valid_from":"2026-12-01","valid_until":null,"approval_status":"Pending four-eyes approval (first approval done)"},
    {"purpose":"Direct debit","holder":"BauParts GmbH","iban":"DE44 7002 0270 0012 3130 00","bic":"HYVEDEMMXXX","bank_name":"UniCredit Bank","valid_from":"2022-04-01","valid_until":null,"approval_status":"Approved"}]'),
('bauparts-augsburg', 'bauparts', false, 'Augsburg', null, null, null,
  null, null, null, null, null,
  'Haunstetter Str. 112', '86161', 'Augsburg', 'Germany', '+49 821 778 400', null,
  null, 'Completed',
  '[{"name":"Tim Öztürk","function":"Branch Manager","area":"Orders & dispatch","phone":"+49 821 778 400","extension":"401","mobile":"+49 171 778 4010","email":"t.oeztuerk@bauparts.de","primary":true}]',
  null),
('bauparts-stuttgart', 'bauparts', false, 'Stuttgart', null, null, null,
  null, null, null, null, null,
  'Heilbronner Str. 340', '70469', 'Stuttgart', 'Germany', '+49 711 900 220', 'stuttgart@bauparts.de',
  null, 'In progress',
  '[{"name":"Aylin Schreiber","function":"Branch Manager","area":"Orders & dispatch","phone":"+49 711 900 220","extension":"221","mobile":null,"email":"a.schreiber@bauparts.de","primary":true}]',
  null)
on conflict (id) do update set
  branch_name = excluded.branch_name, legal_name = excluded.legal_name, legal_form = excluded.legal_form,
  industry = excluded.industry, vat_id = excluded.vat_id, tax_number = excluded.tax_number,
  register_no = excluded.register_no, register_court = excluded.register_court, website = excluded.website,
  street = excluded.street, postcode = excluded.postcode, city = excluded.city, country = excluded.country,
  phone = excluded.phone, email = excluded.email, correspondence_language = excluded.correspondence_language,
  onboarding_status = excluded.onboarding_status, contacts = excluded.contacts,
  bank_accounts = excluded.bank_accounts, updated_at = now();

-- ── Backfill: every supplier has a relation with Urban Habitat ──────────────
insert into supplier_relations (id, principal_id, supplier_id, stage, status)
select
  'rel:principal_urban_habitat:' || s.id,
  'principal_urban_habitat',
  s.id,
  lower(s.stage),
  case when s.compliance = 'Blocked' then 'Blocked' else 'Approved' end
from suppliers s
on conflict (id) do nothing;

-- ── Portal companies: relations (values from src/data.ts) ───────────────────
insert into supplier_relations (id, principal_id, supplier_id, stage, status, pending_count, changes_requested_count) values
('rel:principal_urban_habitat:supplier_martin_weber', 'principal_urban_habitat', 'supplier_martin_weber', 'supplier', 'Approved', 1, 0),
('rel:principal_wincasa:supplier_martin_weber', 'principal_wincasa', 'supplier_martin_weber', 'supplier', 'Approved', 0, 0),
('rel:principal_gch:supplier_martin_weber', 'principal_gch', 'supplier_martin_weber', 'supplier', 'Approved', 0, 0),
('rel:principal_at_immobilien:supplier_martin_weber', 'principal_at_immobilien', 'supplier_martin_weber', 'prospect', 'Approved', 3, 0),
('rel:principal_urban_habitat:supplier_mehmet_yilmaz', 'principal_urban_habitat', 'supplier_mehmet_yilmaz', 'prospect', 'Approved', 4, 1),
('rel:principal_wincasa:supplier_mehmet_yilmaz', 'principal_wincasa', 'supplier_mehmet_yilmaz', 'prospect', 'Approved', 0, 0)
on conflict (id) do update set
  stage = excluded.stage, status = excluded.status,
  pending_count = excluded.pending_count, changes_requested_count = excluded.changes_requested_count;

-- ── BauParts: relations from the SupplierRelation / GroupCompanies sheets ───
-- Workbook status "Active" = Approved. Nordwohn's owner (Jonas Keller) is not
-- one of Urban Habitat's users, so owner_user_id stays null there. Sabine is-- looked up rather than hard-coded, so a project without her users row still runs.
insert into supplier_relations (id, principal_id, supplier_id, stage, status, status_reason, status_until,
                                role, business_partner_no, owner_user_id, segmentation, premium,
                                internal_note, group_companies) values
('rel:principal_urban_habitat:bauparts', 'principal_urban_habitat', 'bauparts', 'supplier', 'Approved', null, null,
  'Creditor & debtor', '4711-0045', (select id from users where id = 'u-sabine-mueller'), 'A', true,
  'Preferred partner for scaffolding in Munich area. Framework renewal in negotiation.',
  '[{"name":"Urbania Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300045","debtor_no":null,"status":"Active","status_reason":null,"since":"2021-03-01"},
    {"name":"Urbania Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor & debtor","creditor_no":"310077","debtor_no":"100812","status":"Active","status_reason":null,"since":"2022-04-01"},
    {"name":"Urbania Hotels GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310078","debtor_no":null,"status":"Blocked","status_reason":"Quality issues (ticket QM-2291)","since":"2026-09-14"}]'),
('rel:principal_nordwohn:bauparts', 'principal_nordwohn', 'bauparts', 'supplier', 'Inactive', 'Company holidays', '2027-01-06',
  'Creditor', 'NW-88213', null, 'B', false,
  'Only scaffolding orders.',
  '[{"name":"Nordwohn AG","erp_system":"SAP S/4HANA","role":"Creditor","creditor_no":"NW-88213","debtor_no":null,"status":"Inactive","status_reason":"Company holidays until 2027-01-06","since":"2026-12-21"}]')
on conflict (id) do update set
  stage = excluded.stage, status = excluded.status, status_reason = excluded.status_reason,
  status_until = excluded.status_until, role = excluded.role, business_partner_no = excluded.business_partner_no,
  owner_user_id = excluded.owner_user_id, segmentation = excluded.segmentation, premium = excluded.premium,
  internal_note = excluded.internal_note, group_companies = excluded.group_companies;

-- ── BauParts: profile activity (was the ACTIVITY constant in SupplierProfile.tsx) ──
-- The first two are relative to the day this runs, in Berlin time, so they read
-- "Today, 09:14" and "Yesterday" on that day.
insert into activity_log (occurred_at, actor, entity_name, supplier_id, action, detail, tone)
select v.occurred_at, v.actor, 'BauParts GmbH', 'bauparts', v.action, v.detail, v.tone
from (values
  ((date_trunc('day', now() at time zone 'Europe/Berlin') + interval '9 hours 14 minutes') at time zone 'Europe/Berlin',
    'Laura Heinz', 'IBAN change request submitted by supplier', 'New payout account Commerzbank from 2026-12-01', 'warning'),
  ((date_trunc('day', now() at time zone 'Europe/Berlin') - interval '1 day' + interval '15 hours 30 minutes') at time zone 'Europe/Berlin',
    'Sabine Müller', 'Manual compliance reminder sent', 'Trade Licence', 'neutral'),
  (timestamptz '2026-06-01 08:00 Europe/Berlin', 'System', '30-day auto-notification sent for ISO 9001', null, 'danger'),
  (timestamptz '2026-05-15 08:00 Europe/Berlin', 'System', 'Public Liability Insurance expired — supplier blocked', 'Automatic block (missing document)', 'danger'),
  (timestamptz '2026-03-10 11:20 Europe/Berlin', 'Laura Heinz', 'Compliance resolved — insurance uploaded', 'Automatic unblock', 'success'),
  (timestamptz '2026-02-18 08:00 Europe/Berlin', 'System', 'Compliance flag raised on Framework Contract', null, 'warning'),
  (timestamptz '2026-01-03 08:00 Europe/Berlin', 'System', 'Contract renewal reminder triggered', 'FWK-2024-0047', 'neutral'),
  (timestamptz '2025-12-15 10:00 Europe/Berlin', 'Sabine Müller', 'Profile last updated — annual review', null, 'neutral')
) as v(occurred_at, actor, action, detail, tone)
where not exists (
  select 1 from activity_log l where l.supplier_id = 'bauparts' and l.action = v.action
);

-- ── Make the API see the new tables and columns straight away ───────────────
notify pgrst, 'reload schema';

-- ── Check: expect associates ≥ 34, relations ≥ 37, bauparts_activity = 8 ────
select
  (select count(*) from supplier_associates)                        as associates,
  (select count(*) from supplier_relations)                         as relations,
  (select count(*) from activity_log where supplier_id = 'bauparts') as bauparts_activity;
