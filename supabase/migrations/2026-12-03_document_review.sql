-- LYNK-114 -- Document review lightbox (supplier profile, Compliance tab).
--
-- Builds on 2026-12-03_supplier_notes.sql (it writes the new activity tones);
-- run that one first.
--
-- Statuses (supplier_docs.status stays free text; the app maps it):
--   pending-review      open item: Approve / Request update / Reject
--   rejected-resubmit   "Update requested": back with the supplier as a task
--   rejected            new, final: the supplier cannot resubmit this file
--   upload-requested    new: a missing document was requested from the supplier
--   valid / warning-60 / warning-30 / blocked   unchanged
--
-- Schema (supplier_docs):
--   uploaded_by, uploaded_at   who uploaded the file under review, and when
--   check_result               e.g. "BZSt online check passed . 03 Nov 2026"
--   requires_four_eyes         approval needs two different people
--   first_approved_by/_at      the first of the two approvals
--   data_change_id             the data change the document backs (bank
--                              confirmation -> IBAN change); its second
--                              approval also approves that change
--   document_type, issuing_institution, does_not_expire are re-declared here
--   (2026-07-30_add_document_metadata.sql) so a fresh schema has them too.
--   history items may now carry reason and comment, and the types
--   first-approval | approved | update-requested | rejected | upload-requested.
--
-- Data: BauParts documents as in the wireframe, with uploader, upload date,
-- check result, history and a sample file; the IBAN change dgr-1 and its
-- ticket t5 now describe the Commerzbank account that is waiting for its
-- second approval; a review ticket for the resubmitted Conflict Minerals
-- Declaration.
--
-- Run in the Supabase SQL editor. Safe to re-run.

-- == Schema ==================================================================
alter table supplier_docs add column if not exists document_type text;
alter table supplier_docs add column if not exists issuing_institution text;
alter table supplier_docs add column if not exists does_not_expire boolean not null default false;
alter table supplier_docs add column if not exists uploaded_by text;
alter table supplier_docs add column if not exists uploaded_at timestamptz;
alter table supplier_docs add column if not exists check_result text;
alter table supplier_docs add column if not exists requires_four_eyes boolean not null default false;
alter table supplier_docs add column if not exists first_approved_by text references users(id) on delete set null;
alter table supplier_docs add column if not exists first_approved_at timestamptz;
alter table supplier_docs add column if not exists data_change_id text
  references data_governance_requests(id) on delete set null;

-- == IBAN change: the Commerzbank account, first approval by Jonas Becker ====
update data_governance_requests set
  requested_by = 'Laura Heinz',
  requested_at = '27 Nov 2026, 09:14',
  reason = 'New payout account at Commerzbank, valid as of 01 Dec 2026. The UniCredit account ends on 30 Nov 2026.',
  fields = '[{"label":"IBAN","before":"DE44 7002 0270 0012 3130 00","after":"DE21 7004 0041 0222 4410 00","sensitive":true},
             {"label":"Bank Name","before":"UniCredit Bank","after":"Commerzbank"},
             {"label":"BIC / SWIFT","before":"HYVEDEMMXXX","after":"COBADEFFXXX"},
             {"label":"Valid from","before":"2021-03-01","after":"2026-12-01"}]',
  status = U&'Endorsed \2014 Awaiting 2nd Approval',
  approval_step = 2,
  endorsed_by = (select id from users where id = 'u-jonas-becker'),
  endorsed_at = '28 Nov 2026, 16:05',
  rejection_reason = null
 where id = 'dgr-1';

update tickets set
  title = U&'IBAN change request \2014 awaiting second approval',
  age_label = '5 days ago', primary_action = 'Approve',
  status = 'To do', resolved = false, resolved_at = null
 where id = 't5';

-- == BauParts documents ======================================================
-- Conflict Minerals: the supplier resubmitted as requested.
-- \u0055 is U: the SQL Editor reads a keyword plus a word as a table name, even inside strings.
update supplier_docs set
  expiry_date = '30 Sep 2027', days_until_expiry = 301, status = 'pending-review',
  status_note = 'BauParts GmbH resubmitted the declaration as requested. It is waiting for your review.',
  uploaded_by = 'Laura Heinz', uploaded_at = timestamptz '2026-11-28 10:20 Europe/Berlin',
  check_result = 'Manual review', file_url = '/samples/sample-document.pdf',
  history = '[{"date":"02 Feb 2026","event":"Document uploaded by supplier","actor":"Jonas Bauer","type":"upload"},
              {"date":"05 Feb 2026","event":"\u0055pdate requested","actor":"Sabine M\u00fcller","type":"update-requested","reason":"Unreadable or incomplete","comment":"Smelter list is incomplete."},
              {"date":"28 Nov 2026","event":"Resubmitted by supplier","actor":"Laura Heinz","type":"upload"}]'
 where id = 'doc-002';

-- ISO 9001: renewal waiting for review (history unchanged). Status set here too,
-- so the check holds even if the renewal was approved in the app before.
update supplier_docs set
  status = 'pending-review',
  uploaded_by = 'Jonas Bauer', uploaded_at = timestamptz '2026-06-20 14:12 Europe/Berlin',
  check_result = 'Manual review', file_url = '/samples/sample-document.pdf'
 where id = 'doc-003';

-- Trade Licence: approved, expiring 14 Feb 2027.
update supplier_docs set
  expiry_date = '14 Feb 2027', days_until_expiry = 73, status = 'warning-60',
  uploaded_by = 'Laura Heinz', uploaded_at = timestamptz '2024-08-31 11:00 Europe/Berlin',
  check_result = 'Manual review', file_url = '/samples/sample-document.pdf',
  history = '[{"date":"31 Aug 2024","event":"Document verified \u2014 valid","actor":"System","type":"verified"},
              {"date":"01 Dec 2026","event":"Reminder sent automatically","actor":"System","type":"reminder"}]'
 where id = 'doc-006';

insert into supplier_docs (id, supplier_id, supplier_name, trade, document_name, document_category,
                           expiry_date, days_until_expiry, does_not_expire, status, status_note, history,
                           uploaded_by, uploaded_at, check_result, requires_four_eyes,
                           first_approved_by, first_approved_at, data_change_id, file_url)
values
  ('doc-bauparts-48b', 'bauparts', 'BauParts GmbH', 'Construction',
    U&'Exemption certificate \00A7 48b EStG', 'Tax', '31 Dec 2027', 393, false, 'valid', null,
    '[{"date":"03 Nov 2026","event":"Document uploaded by supplier","actor":"Laura Heinz","type":"upload"},
      {"date":"03 Nov 2026","event":"BZSt online check passed","actor":"System","type":"verified"},
      {"date":"04 Nov 2026","event":"Approved","actor":"Sabine M\u00fcller","type":"approved"}]',
    'Laura Heinz', timestamptz '2026-11-03 09:00 Europe/Berlin',
    U&'BZSt online check passed \00B7 03 Nov 2026', false, null, null, null, '/samples/sample-document.pdf'),
  ('doc-bauparts-coc', 'bauparts', 'BauParts GmbH', 'Construction',
    'Code of Conduct', 'Compliance', null, 0, true, 'valid', null,
    '[{"date":"12 Mar 2025","event":"Signed by supplier","actor":"Laura Heinz","type":"upload"},
      {"date":"14 Mar 2025","event":"Approved","actor":"Sabine M\u00fcller","type":"approved"}]',
    'Laura Heinz', timestamptz '2025-03-12 10:41 Europe/Berlin',
    'Signed', false, null, null, null, '/samples/sample-document.pdf'),
  ('doc-bauparts-bank-confirmation', 'bauparts', 'BauParts GmbH', 'Construction',
    'Bank confirmation', 'Finance', null, 0, true, 'pending-review',
    'Confirms the new Commerzbank payout account. Needs a second approval by a different person.',
    '[{"date":"27 Nov 2026","event":"Document uploaded by supplier","actor":"Laura Heinz","type":"upload"},
      {"date":"28 Nov 2026","event":"First approval","actor":"Jonas Becker","type":"first-approval"}]',
    'Laura Heinz', timestamptz '2026-11-27 09:14 Europe/Berlin',
    null, true, (select id from users where id = 'u-jonas-becker'),
    timestamptz '2026-11-28 16:05 Europe/Berlin',
    (select id from data_governance_requests where id = 'dgr-1'), '/samples/sample-document.pdf')
on conflict (id) do update set
  document_name = excluded.document_name, document_category = excluded.document_category,
  expiry_date = excluded.expiry_date, days_until_expiry = excluded.days_until_expiry,
  does_not_expire = excluded.does_not_expire, status = excluded.status, status_note = excluded.status_note,
  history = excluded.history, uploaded_by = excluded.uploaded_by, uploaded_at = excluded.uploaded_at,
  check_result = excluded.check_result, requires_four_eyes = excluded.requires_four_eyes,
  first_approved_by = excluded.first_approved_by, first_approved_at = excluded.first_approved_at,
  data_change_id = excluded.data_change_id, file_url = excluded.file_url;

-- The Heckmann bank confirmation is four-eyes too (already approved).
update supplier_docs set requires_four_eyes = true, does_not_expire = true
 where id = 'doc-heckmann-bank-confirmation';

-- == Ticket for the resubmitted declaration ==================================
insert into tickets (id, title, criticality, entity_name, entity_type, age_label, primary_action,
                     source, category, target_id)
values ('t-bauparts-cmd', U&'Conflict Minerals Declaration \2014 resubmitted, review needed', 'high',
        'BauParts GmbH', 'Supplier', '5 days ago', 'Review', 'compliance-monitoring',
        'Document compliance', 'doc-002')
on conflict (id) do update set
  title = excluded.title, primary_action = excluded.primary_action, target_id = excluded.target_id,
  status = 'To do', resolved = false, resolved_at = null;

-- == Activity: the resubmission ==============================================
insert into activity_log (occurred_at, actor, entity_name, supplier_id, principal_id, action, detail, tone, kind)
select timestamptz '2026-11-28 10:20 Europe/Berlin', 'Laura Heinz', 'BauParts GmbH', 'bauparts',
       'principal_urban_habitat', 'Document resubmitted by supplier', 'Conflict Minerals Declaration',
       'warning', 'document'
where exists (select 1 from suppliers where id = 'bauparts')
  and not exists (select 1 from activity_log
                   where supplier_id = 'bauparts' and action = 'Document resubmitted by supplier'
                     and detail = 'Conflict Minerals Declaration');

-- == Make the API see the new columns straight away ==========================
notify pgrst, 'reload schema';

-- == Check: expect 6 / 3 / 1 / 2 =============================================
select
  (select count(*) from supplier_docs where supplier_id = 'bauparts')                            as bauparts_docs,
  (select count(*) from supplier_docs where supplier_id = 'bauparts' and status = 'pending-review') as need_review,
  (select count(*) from supplier_docs
    where id = 'doc-bauparts-bank-confirmation' and first_approved_by = 'u-jonas-becker'
      and data_change_id = 'dgr-1')                                                             as bank_first_approval,
  (select approval_step from data_governance_requests where id = 'dgr-1')                        as iban_step;
