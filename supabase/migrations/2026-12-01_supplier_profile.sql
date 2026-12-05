-- LYNK-114 — Supplier profile (principal view).
--
-- Builds on 2026-12-01_supplier_associates_and_relations.sql (LYNK-122); run
-- that one first.
--
-- Schema:
--   supplier_associates  + services jsonb, regions jsonb (per associate).
--                        services item: {marketplace, category, service,
--                        pricing_type, price, unit, available}; marketplace is
--                        the principal id — a principal only sees its own.
--                        regions item: {country, state, district, zip_codes}.
--   supplier_relations   + status_changed_by (display name, 'System' for an
--                        automatic change) and status_changed_at, so the
--                        profile can say "blocked by X since Y".
--   activity_log         + principal_id (a relation's history belongs to one
--                        principal) and kind ('status' | 'document' | 'data')
--                        for the Activity tab filter.
--   bank_accounts items  gain approvals / approvals_required (four-eyes:
--                        "Waiting for approval · 1 of 2"); approval_status is
--                        normalised to Approved | Pending | Rejected.
--
-- Data — one seeded supplier per profile state, so every environment shows them:
--   bauparts     approved, one group company blocked, 3 branches
--   heckmann     all fine, single branch
--   steinbach    blocked manually (Sabine Müller, with a reason)
--   riedel       blocked automatically (System: insurance expired)
--   hoffmann     inactive until 1 Mar 2027
--   techparts    no owner
--   novak        prospect (onboarding)
--   keller       only required data
--
-- Run in the Supabase SQL editor. Safe to re-run: guarded DDL, idempotent
-- updates, and inserts that skip rows already there.

-- ── Schema ──────────────────────────────────────────────────────────────────
alter table supplier_associates add column if not exists services jsonb;
alter table supplier_associates add column if not exists regions jsonb;

alter table supplier_relations add column if not exists status_changed_by text;
alter table supplier_relations add column if not exists status_changed_at timestamptz;

alter table activity_log add column if not exists principal_id text;
alter table activity_log add column if not exists kind text
  check (kind in ('status','document','data'));
create index if not exists activity_log_principal_supplier_idx
  on activity_log (principal_id, supplier_id, occurred_at desc);

-- ── Activity: every supplier history so far is Urban Habitat's ──────────────
update activity_log
   set principal_id = 'principal_urban_habitat'
 where supplier_id is not null and principal_id is null;

update activity_log set kind = case action
    when 'IBAN change request submitted by supplier'              then 'data'
    when 'Manual compliance reminder sent'                        then 'document'
    when '30-day auto-notification sent for ISO 9001'             then 'document'
    when 'Public Liability Insurance expired — supplier blocked'  then 'status'
    when 'Compliance resolved — insurance uploaded'               then 'status'
    when 'Compliance flag raised on Framework Contract'           then 'document'
    when 'Contract renewal reminder triggered'                    then 'document'
    when 'Profile last updated — annual review'                   then 'data'
  end
 where supplier_id = 'bauparts' and kind is null;

-- ── Services and regions: backfill every head office from the old arrays ────
update supplier_associates a
   set services = coalesce((
         select jsonb_agg(jsonb_build_object(
           'marketplace', 'principal_urban_habitat', 'category', s.trade, 'service', c,
           'pricing_type', 'As per contract', 'price', null, 'unit', null, 'available', true))
         from unnest(s.capabilities) c), '[]'::jsonb),
       regions = coalesce((
         select jsonb_agg(jsonb_build_object('country', 'DE', 'state', r, 'district', null, 'zip_codes', null))
         from unnest(s.regions_served) r), '[]'::jsonb)
  from suppliers s
 where a.supplier_id = s.id and a.is_hq and a.services is null;

-- ── BauParts (LYNK-114 workbook: Services, Regions, BankAccounts) ───────────
update supplier_associates set
  services = '[
    {"marketplace":"principal_urban_habitat","category":"Construction","service":"Concrete formwork","pricing_type":"As per contract (SPA Bau Bayern 2026)","price":null,"unit":null,"available":true},
    {"marketplace":"principal_urban_habitat","category":"Construction","service":"Steel erection","pricing_type":"As per contract (SPA Bau Bayern 2026)","price":null,"unit":null,"available":true},
    {"marketplace":"principal_urban_habitat","category":"Site Safety","service":"Scaffold supply","pricing_type":"Hourly rate","price":68,"unit":"per hour","available":true},
    {"marketplace":"principal_urban_habitat","category":"Site Safety","service":"Safety barriers","pricing_type":"As per contract","price":null,"unit":null,"available":true},
    {"marketplace":"principal_nordwohn","category":"Site Safety","service":"Scaffold supply","pricing_type":"Hourly rate","price":72,"unit":"per hour","available":true}]',
  regions = '[
    {"country":"DE","state":"Bavaria","district":"Upper Bavaria","zip_codes":"80*, 81*, 82*, 85*"},
    {"country":"DE","state":"Bavaria","district":"Lower Bavaria","zip_codes":"84*"}]',
  bank_accounts = '[
    {"purpose":"Payout","holder":"BauParts GmbH","iban":"DE44 7002 0270 0012 3130 00","bic":"HYVEDEMMXXX","bank_name":"UniCredit Bank","valid_from":"2021-03-01","valid_until":"2026-11-30","approval_status":"Approved","approvals":2,"approvals_required":2},
    {"purpose":"Payout","holder":"BauParts GmbH","iban":"DE21 7004 0041 0222 4410 00","bic":"COBADEFFXXX","bank_name":"Commerzbank","valid_from":"2026-12-01","valid_until":null,"approval_status":"Pending","approvals":1,"approvals_required":2},
    {"purpose":"Direct debit","holder":"BauParts GmbH","iban":"DE44 7002 0270 0012 3130 00","bic":"HYVEDEMMXXX","bank_name":"UniCredit Bank","valid_from":"2022-04-01","valid_until":null,"approval_status":"Approved","approvals":2,"approvals_required":2}]'
 where id = 'bauparts-hq';

update supplier_associates set
  services = '[{"marketplace":"principal_urban_habitat","category":"Site Safety","service":"Scaffold supply","pricing_type":"Hourly rate","price":68,"unit":"per hour","available":true}]',
  regions  = '[{"country":"DE","state":"Bavaria","district":"Swabia","zip_codes":"86*, 87*, 89*"}]'
 where id = 'bauparts-augsburg';

update supplier_associates set
  services = '[{"marketplace":"principal_urban_habitat","category":"Construction","service":"Concrete formwork","pricing_type":"As per contract","price":null,"unit":null,"available":false}]',
  regions  = '[{"country":"DE","state":"Baden-Württemberg","district":"Stuttgart","zip_codes":"70*, 71*, 73*"}]'
 where id = 'bauparts-stuttgart';

-- Urban Habitat's own group company names ("Urbania" in the workbook).
update supplier_relations set group_companies = '[
    {"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300045","debtor_no":null,"status":"Active","status_reason":null,"since":"2021-03-01"},
    {"name":"Urban Habitat Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor & debtor","creditor_no":"310077","debtor_no":"100812","status":"Active","status_reason":null,"since":"2022-04-01"},
    {"name":"Urban Habitat Hotels GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310078","debtor_no":null,"status":"Blocked","status_reason":"Quality issues (ticket QM-2291)","since":"2026-09-14"}]'
 where id = 'rel:principal_urban_habitat:bauparts';

update supplier_relations set status_changed_by = 'Jonas Keller', status_changed_at = timestamptz '2026-11-02 09:00 Europe/Berlin'
 where id = 'rel:principal_nordwohn:bauparts';

-- ── Heckmann & Söhne: all fine, single branch ───────────────────────────────
update supplier_associates set
  legal_form = 'GmbH', register_no = 'HRB 48211', register_court = 'Düsseldorf Local Court',
  phone = '+49 211 1234 000', email = 'info@heckmann-soehne.de', website = 'heckmann-soehne.de',
  onboarding_status = 'Completed',
  contacts = '[{"name":"Tobias Heckmann","function":"Owner","area":"Management","phone":"+49 211 1234 006","extension":null,"mobile":null,"email":"tobias@heckmann-soehne.de","primary":true},
               {"name":"Miriam Kost","function":"Dispatcher","area":"Orders & dispatch","phone":"+49 211 1234 010","extension":"10","mobile":null,"email":"dispo@heckmann-soehne.de","primary":false}]',
  bank_accounts = '[{"purpose":"Payout","holder":"Heckmann & Söhne GmbH","iban":"DE12 3005 0110 1008 4471 22","bic":"DUSSDEDDXXX","bank_name":"Stadtsparkasse Düsseldorf","valid_from":"2020-01-01","valid_until":null,"approval_status":"Approved","approvals":2,"approvals_required":2}]'
 where id = 'heckmann-hq';

update supplier_relations set
  status = 'Approved', role = 'Creditor', business_partner_no = '4711-0102',
  owner_user_id = (select id from users where id = 'u-jonas-becker'), segmentation = 'A', premium = false,
  group_companies = '[
    {"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300102","debtor_no":null,"status":"Active","status_reason":null,"since":"2020-02-01"},
    {"name":"Urban Habitat Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310102","debtor_no":null,"status":"Active","status_reason":null,"since":"2020-02-01"},
    {"name":"Urban Habitat Hotels GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310103","debtor_no":null,"status":"Active","status_reason":null,"since":"2023-06-01"}]'
 where id = 'rel:principal_urban_habitat:heckmann';

-- Completes Heckmann's required documents, so "all fine" really is all fine.
insert into supplier_docs (id, supplier_id, supplier_name, trade, document_name, document_category,
                           expiry_date, days_until_expiry, status, history)
values ('doc-heckmann-bank-confirmation', 'heckmann', 'Heckmann & Söhne GmbH', 'Logistics',
        'Bank Confirmation Letter', 'Finance', null, 0, 'valid', '[]')
on conflict (id) do nothing;

-- ── TechParts: no owner ─────────────────────────────────────────────────────
update supplier_associates set
  legal_form = 'AG', street = 'Mainzer Landstraße 120', postcode = '60327', city = 'Frankfurt am Main', country = 'Germany',
  phone = '+49 69 1234 000', email = 'info@techparts.eu', vat_id = 'DE811223344',
  bank_accounts = '[{"purpose":"Payout","holder":"TechParts Europa AG","iban":"DE55 5004 0000 0588 1123 00","bic":"COBADEFFXXX","bank_name":"Commerzbank","valid_from":"2022-01-01","valid_until":null,"approval_status":"Approved","approvals":2,"approvals_required":2}]'
 where id = 'techparts-hq';

update supplier_relations set
  status = 'Approved', role = 'Creditor', business_partner_no = '4711-0077', owner_user_id = null,
  group_companies = '[
    {"name":"Urban Habitat Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310077","debtor_no":null,"status":"Active","status_reason":null,"since":"2023-01-01"},
    {"name":"Urban Habitat Hotels GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310079","debtor_no":null,"status":"Active","status_reason":null,"since":"2023-01-01"}]'
 where id = 'rel:principal_urban_habitat:techparts';

-- ── Riedel: blocked automatically ───────────────────────────────────────────
update supplier_relations set
  status = 'Blocked', status_reason = 'Public Liability Insurance expired',
  status_changed_by = 'System', status_changed_at = timestamptz '2026-05-11 06:00 Europe/Berlin',
  role = 'Creditor', business_partner_no = '4711-0031',
  owner_user_id = (select id from users where id = 'u-katharina-wiedemann'),
  group_companies = '[
    {"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300031","debtor_no":null,"status":"Active","status_reason":null,"since":"2019-05-01"},
    {"name":"Urban Habitat Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310031","debtor_no":null,"status":"Active","status_reason":null,"since":"2019-05-01"}]'
 where id = 'rel:principal_urban_habitat:riedel';

-- ── Steinbach: blocked manually ─────────────────────────────────────────────
update supplier_relations set
  status = 'Blocked', status_reason = 'Repeated safety violations on site (ticket QM-2310)',
  status_changed_by = 'Sabine Müller', status_changed_at = timestamptz '2026-10-14 09:30 Europe/Berlin',
  role = 'Creditor', business_partner_no = '4711-0058',
  owner_user_id = (select id from users where id = 'u-sabine-mueller'),
  group_companies = '[
    {"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300058","debtor_no":null,"status":"Active","status_reason":null,"since":"2021-08-01"},
    {"name":"Urban Habitat Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310058","debtor_no":null,"status":"Active","status_reason":null,"since":"2021-08-01"},
    {"name":"Urban Habitat Hotels GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310059","debtor_no":null,"status":"Active","status_reason":null,"since":"2022-03-01"}]'
 where id = 'rel:principal_urban_habitat:steinbach';

-- Thiel is Blocked too (compliance); give it the automatic reason it has.
update supplier_relations set
  status_reason = coalesce(status_reason, 'Public Liability Insurance expired'),
  status_changed_by = coalesce(status_changed_by, 'System'),
  status_changed_at = coalesce(status_changed_at, timestamptz '2026-11-20 06:00 Europe/Berlin')
 where id = 'rel:principal_urban_habitat:thiel' and status = 'Blocked';

-- ── Hoffmann: inactive until a date ─────────────────────────────────────────
update supplier_relations set
  status = 'Inactive', status_reason = 'Winter break', status_until = '2027-03-01',
  status_changed_by = 'Leonie Hartmann', status_changed_at = timestamptz '2026-11-28 10:00 Europe/Berlin',
  role = 'Creditor', business_partner_no = '4711-0090',
  owner_user_id = (select id from users where id = 'u-leonie-hartmann'),
  group_companies = '[{"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300090","debtor_no":null,"status":"Active","status_reason":null,"since":"2022-04-01"}]'
 where id = 'rel:principal_urban_habitat:hoffmann';

-- ── Keller: only required data ──────────────────────────────────────────────
-- Exactly the fields LYNK-114 marks Required, nothing optional.
update supplier_associates set
  branch_name = 'Berlin', legal_name = 'Keller Renovierungen GmbH', legal_form = 'GmbH',
  street = 'Oranienstraße 12', postcode = '10999', city = 'Berlin', country = 'Germany',
  phone = '+49 30 1234 000', email = 'info@keller-renovierung.de', vat_id = 'DE299118877',
  contacts = '[{"name":"Julia Keller","function":"Owner","area":"Management","phone":"+49 30 1234 025","extension":null,"mobile":null,"email":"julia@keller-renovierung.de","primary":true}]',
  bank_accounts = '[{"purpose":"Payout","holder":"Keller Renovierungen GmbH","iban":"DE70 1007 0000 0123 4567 89","bic":null,"bank_name":null,"valid_from":"2024-01-01","valid_until":null,"approval_status":"Approved","approvals":2,"approvals_required":2}]',
  services = '[{"marketplace":"principal_urban_habitat","category":"Renovation","service":"Renovation","pricing_type":null,"price":null,"unit":null,"available":true}]',
  regions = '[{"country":"DE","state":"Berlin","district":null,"zip_codes":null}]'
 where id = 'keller-hq';

update supplier_relations set
  status = 'Approved', role = 'Creditor', business_partner_no = '4711-0140',
  owner_user_id = (select id from users where id = 'u-tobias-huber'),
  group_companies = '[{"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300140","debtor_no":null,"status":"Active","status_reason":null,"since":"2024-01-01"}]'
 where id = 'rel:principal_urban_habitat:keller';

-- ── Status history for the seeded states ────────────────────────────────────
insert into activity_log (occurred_at, actor, entity_name, supplier_id, principal_id, action, detail, tone, kind)
select v.occurred_at, v.actor, s.name, v.supplier_id, v.principal_id, v.action, v.detail, v.tone, 'status'
from (values
  (timestamptz '2026-09-14 11:00 Europe/Berlin', 'Lukas Hoffmann', 'bauparts', 'principal_urban_habitat',
    'Supplier blocked for Urban Habitat Hotels GmbH', 'Quality issues (ticket QM-2291)', 'danger'),
  (timestamptz '2026-11-02 09:00 Europe/Berlin', 'Jonas Keller', 'bauparts', 'principal_nordwohn',
    'Set inactive until 2027-01-06', 'Company holidays', 'neutral'),
  (timestamptz '2026-05-11 06:00 Europe/Berlin', 'System', 'riedel', 'principal_urban_habitat',
    'Public Liability Insurance expired — supplier blocked', 'Automatic block (missing document)', 'danger'),
  (timestamptz '2026-10-14 09:30 Europe/Berlin', 'Sabine Müller', 'steinbach', 'principal_urban_habitat',
    'Supplier blocked', 'Repeated safety violations on site (ticket QM-2310)', 'danger'),
  (timestamptz '2026-11-20 06:00 Europe/Berlin', 'System', 'thiel', 'principal_urban_habitat',
    'Public Liability Insurance expired — supplier blocked', 'Automatic block (missing document)', 'danger'),
  (timestamptz '2026-11-28 10:00 Europe/Berlin', 'Leonie Hartmann', 'hoffmann', 'principal_urban_habitat',
    'Set inactive until 2027-03-01', 'Winter break', 'neutral')
) as v(occurred_at, actor, supplier_id, principal_id, action, detail, tone)
join suppliers s on s.id = v.supplier_id
where not exists (
  select 1 from activity_log l
   where l.supplier_id = v.supplier_id and l.principal_id = v.principal_id and l.action = v.action
);

-- ── Make the API see the new columns straight away ──────────────────────────
notify pgrst, 'reload schema';

-- ── Check: expect 8 / 8 / 0 / 3 ─────────────────────────────────────────────
select
  (select count(*) from supplier_relations
    where id in ('rel:principal_urban_habitat:bauparts','rel:principal_urban_habitat:heckmann',
                 'rel:principal_urban_habitat:steinbach','rel:principal_urban_habitat:riedel',
                 'rel:principal_urban_habitat:hoffmann','rel:principal_urban_habitat:techparts',
                 'rel:principal_urban_habitat:novak','rel:principal_urban_habitat:keller')) as state_relations,
  (select count(*) from activity_log where kind = 'status' and supplier_id is not null)   as status_entries,
  (select count(*) from supplier_associates where services is null)                       as without_services,
  (select count(*) from supplier_associates where supplier_id = 'bauparts' and services is not null) as bauparts_with_services;
