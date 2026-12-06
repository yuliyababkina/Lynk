-- LYNK-114 -- Scenario "Approved, all good, single branch": Vogel Dachtechnik.
--
-- Builds on 2026-12-06_principal_switch.sql; run that one first.
--
-- No schema change. Fills in Vogel Dachtechnik GmbH (one associate, Urban
-- Habitat) so its profile has nothing to flag: complete company data and
-- contacts, an approved payout account valid today, all five required
-- documents approved and not expiring soon, relation data with an owner, two
-- active group companies, an active contract running until 2028, no open tasks
-- and a short, calm history.
--
-- Pure ASCII (German letters as U& escapes). Safe to re-run: updates by id,
-- inserts with fixed ids that update on conflict, activity rows that skip
-- entries already there. Ends with a check row.

-- == Company data, contacts, bank accounts (head office = only branch) =======
update supplier_associates set
  branch_name = U&'D\00FCsseldorf',
  legal_form = 'GmbH',
  industry = 'Roofing',
  vat_id = 'DE301558214',
  tax_number = '103/5714/2208',
  register_no = 'HRB 81422',
  register_court = U&'D\00FCsseldorf Local Court',
  website = 'vogel-dach.de',
  street = 'Kesselstrasse 9',
  postcode = '40221',
  city = U&'D\00FCsseldorf',
  country = 'Germany',
  phone = '+49 211 1234 000',
  email = 'info@vogel-dach.de',
  correspondence_language = 'German',
  onboarding_status = 'Completed',
  contacts = '[{"area":"Orders & dispatch","name":"Hans Vogel","function":"Owner","phone":"+49 211 1234 015","extension":"15","mobile":"+49 171 223 4015","email":"hans@vogel-dach.de","primary":true},
               {"area":"Accounting","name":"Petra Lenz","function":"Bookkeeping","phone":"+49 211 1234 020","extension":"20","mobile":null,"email":"buchhaltung@vogel-dach.de","primary":false},
               {"area":"Emergency","name":"Storm damage hotline","function":"24/7 dispatch","phone":"+49 211 1234 999","extension":null,"mobile":null,"email":"notdienst@vogel-dach.de","primary":false}]',
  bank_accounts = '[{"purpose":"Payout","holder":"Vogel Dachtechnik GmbH","iban":"DE12 3005 0110 1008 4471 25","bic":"DUSSDEDDXXX","bank_name":"Stadtsparkasse Duesseldorf","valid_from":"2023-01-01","valid_until":null,"approval_status":"Approved","approvals":2,"approvals_required":2}]',
  updated_at = now()
 where id = 'vogel-hq';

-- == Relation with Urban Habitat ==============================================
update supplier_relations set
  status = 'Approved',
  role = 'Creditor',
  business_partner_no = '4711-0095',
  owner_user_id = (select u.id from users u where u.id = 'u-leonie-hartmann'),
  segmentation = 'A',
  premium = true,
  id_no_2 = '300112',
  team_code = 'RF-02',
  erp_sync_status = 'synced',
  erp_synced_at = timestamptz '2026-12-01 07:30 Europe/Berlin',
  group_companies = '[{"name":"Urban Habitat Residential GmbH","erp_system":"SAP S/4HANA Residential","role":"Creditor","creditor_no":"300112","debtor_no":null,"status":"Active","status_reason":null,"since":"2023-02-01"},
                      {"name":"Urban Habitat Commercial GmbH","erp_system":"SAP S/4HANA Commercial","role":"Creditor","creditor_no":"310140","debtor_no":null,"status":"Active","status_reason":null,"since":"2023-02-01"}]',
  additional_fields = '[{"label":"SAP search term 1 / 2","value":"VOGEL / DUS","maintained_by":"Principal"}]'
 where id = 'rel:principal_urban_habitat:vogel';

-- == Required documents, all approved =========================================
insert into supplier_docs (id, supplier_id, supplier_name, trade, document_name, document_category,
                           expiry_date, days_until_expiry, does_not_expire, status, history,
                           uploaded_by, uploaded_at, check_result, file_url)
select v.id, 'vogel', 'Vogel Dachtechnik GmbH', 'Roofing', v.name, v.category, v.expiry, v.days, v.no_expiry,
       'valid', v.history::jsonb, 'Hans Vogel', v.uploaded, v.check_result, '/samples/sample-document.pdf'
from (values
  ('doc-vogel-incorporation', 'Certificate of Incorporation', 'Legal', null, 0, true,
   timestamptz '2023-01-12 09:00 Europe/Berlin', 'Manual review passed',
   '[{"date":"12 Jan 2023","event":"Document uploaded by supplier","actor":"Hans Vogel","type":"upload"},{"date":"13 Jan 2023","event":"Approved","actor":"Leonie Hartmann","type":"approved"}]'),
  ('doc-vogel-vat', 'VAT Registration Certificate', 'Tax', null, 0, true,
   timestamptz '2023-01-12 09:05 Europe/Berlin', 'Manual review passed',
   '[{"date":"12 Jan 2023","event":"Document uploaded by supplier","actor":"Hans Vogel","type":"upload"},{"date":"13 Jan 2023","event":"Approved","actor":"Leonie Hartmann","type":"approved"}]'),
  ('doc-vogel-liability', 'Public Liability Insurance', 'Insurance', '31 Aug 2028', 634, false,
   timestamptz '2026-08-20 14:10 Europe/Berlin', 'Manual review passed',
   '[{"date":"20 Aug 2026","event":"Document uploaded by supplier","actor":"Hans Vogel","type":"upload"},{"date":"21 Aug 2026","event":"Approved","actor":"Leonie Hartmann","type":"approved"}]'),
  ('doc-vogel-bank', 'Bank Confirmation Letter', 'Finance', null, 0, true,
   timestamptz '2023-01-12 09:10 Europe/Berlin', 'Four-eyes approval complete',
   '[{"date":"12 Jan 2023","event":"Document uploaded by supplier","actor":"Hans Vogel","type":"upload"},{"date":"16 Jan 2023","event":"Approved (second approval)","actor":"Leonie Hartmann","type":"approved"}]'),
  ('doc-vogel-trade', 'Trade Licence', 'Legal', '30 Jun 2029', 937, false,
   timestamptz '2026-11-09 10:00 Europe/Berlin', 'Manual review passed',
   '[{"date":"9 Nov 2026","event":"Document uploaded by supplier","actor":"Hans Vogel","type":"upload"},{"date":"10 Nov 2026","event":"Approved","actor":"Leonie Hartmann","type":"approved"}]')
) as v(id, name, category, expiry, days, no_expiry, uploaded, check_result, history)
where exists (select 1 from suppliers where id = 'vogel')
on conflict (id) do update set
  status = excluded.status, expiry_date = excluded.expiry_date, days_until_expiry = excluded.days_until_expiry,
  does_not_expire = excluded.does_not_expire, history = excluded.history, check_result = excluded.check_result,
  file_url = excluded.file_url;

update supplier_docs set file_url = '/samples/sample-document.pdf' where id = 'doc-018' and file_url is null;

-- == Contract: active until 2028 ==============================================
update contracts set
  title = 'Roof maintenance and storm damage NRW',
  start_date = '01 Feb 2026',
  end_date = '31 Jan 2028',
  renewal_by = '31 Oct 2027',
  time_left_label = '421d left',
  status = 'Active',
  file_name = 'Service_SVC-2026-0031.pdf'
 where id = 'c8';

-- == A short, calm history ====================================================
insert into activity_log (occurred_at, actor, entity_name, supplier_id, principal_id, action, detail, tone, kind)
select v.at, v.actor, 'Vogel Dachtechnik GmbH', 'vogel', 'principal_urban_habitat', v.action, v.detail, v.tone, v.kind
from (values
  (timestamptz '2026-11-10 10:00 Europe/Berlin', 'Leonie Hartmann', 'Document approved: Trade Licence', null, 'success', 'document'),
  (timestamptz '2025-12-15 09:00 Europe/Berlin', 'Leonie Hartmann', 'Profile last updated ' || U&'\2014' || ' annual review', null, 'medium', 'data')
) as v(at, actor, action, detail, tone, kind)
where exists (select 1 from suppliers where id = 'vogel')
  and not exists (select 1 from activity_log a where a.supplier_id = 'vogel' and a.action = v.action and a.occurred_at = v.at);

-- == Check: expect 6 / 0 / Approved / u-leonie-hartmann / 31 Jan 2028 / 2 ======
select
  (select count(*) from supplier_docs where supplier_id = 'vogel' and status = 'valid')            as vogel_valid_docs,
  (select count(*) from tickets where entity_name = 'Vogel Dachtechnik GmbH' and status <> 'Resolved') as vogel_open_tasks,
  (select bank_accounts->0->>'approval_status' from supplier_associates where id = 'vogel-hq')     as vogel_payout,
  (select owner_user_id from supplier_relations where id = 'rel:principal_urban_habitat:vogel')    as vogel_owner,
  (select end_date from contracts where id = 'c8')                                                 as vogel_contract_end,
  (select count(*) from activity_log where supplier_id = 'vogel')                                  as vogel_activity;
