-- LYNK-114 -- Supplier profile: principal-only sections in the Company tab,
-- note attachments, contract file names.
--
-- Builds on 2026-12-03_document_review.sql; run that one first.
--
-- Schema:
--   supplier_relations  principal-internal; the supplier portal never selects
--                       these (PORTAL_RELATION_COLUMNS stays an allow-list).
--     id_no_2             Classification: ID no. 2
--     team_code           Classification: team code
--     erp_sync_status     Accounting: "synced" | "error" | "not-connected"
--     erp_synced_at       Accounting: last successful sync
--     sepa_mandates       Accounting: [{company, reference, since, status}]
--     additional_fields   Additional fields the principal defines and
--                         maintains: [{label, value, maintained_by}]. Fields
--                         the supplier maintains are shared data and do not
--                         belong here.
--   supplier_notes      + attachments [{name, file_url}]: internal files live
--                       on notes (the Internal documents card is gone).
--   contracts           + file_name: the signed PDF, shown on the contract row.
--
-- Data:
--   BauParts (Urban Habitat): ID no. 2, team code, ERP synced, one SEPA
--     mandate, two additional fields; note with Audit_Q2-2026.pdf by Sabine
--     Mueller on 30 Jun 2026; framework contract FWK-2024-0047 gets its PDF.
--   BauParts (Nordwohn): ERP not connected, one additional field.
--
-- Pure ASCII. Safe to re-run: guarded DDL, updates by id, inserts that skip
-- rows already there. Ends with a check row.

-- == Schema ==================================================================
alter table supplier_relations add column if not exists id_no_2 text;
alter table supplier_relations add column if not exists team_code text;
alter table supplier_relations add column if not exists erp_sync_status text;
alter table supplier_relations add column if not exists erp_synced_at timestamptz;
alter table supplier_relations add column if not exists sepa_mandates jsonb not null default '[]'::jsonb;
alter table supplier_relations add column if not exists additional_fields jsonb not null default '[]'::jsonb;

alter table supplier_relations drop constraint if exists supplier_relations_erp_sync_status_check;
alter table supplier_relations add constraint supplier_relations_erp_sync_status_check
  check (erp_sync_status is null or erp_sync_status in ('synced','error','not-connected'));

alter table supplier_notes add column if not exists attachments jsonb not null default '[]'::jsonb;

alter table contracts add column if not exists file_name text;

-- == BauParts relations ======================================================
update supplier_relations set
  id_no_2 = '300045',
  team_code = 'PB-01',
  erp_sync_status = 'synced',
  erp_synced_at = timestamptz '2026-11-12 08:14 Europe/Berlin',
  sepa_mandates = '[{"company":"Urban Habitat Commercial GmbH","reference":"URB-C-000812","since":"2022-04-01","status":"Active (B2B)"}]',
  additional_fields = '[{"label":"SAP search term 1 / 2","value":"BAUPARTS / MUC","maintained_by":"Principal"},
                        {"label":"KYC compliance check","value":"Passed 10 Mar 2026","maintained_by":"Principal (compliance team)"}]'
 where id = 'rel:principal_urban_habitat:bauparts';

update supplier_relations set
  erp_sync_status = 'not-connected',
  erp_synced_at = null,
  additional_fields = '[{"label":"Framework category","value":"B - regional","maintained_by":"Principal"}]'
 where id = 'rel:principal_nordwohn:bauparts';

-- == Note with the Q2 audit report ===========================================
insert into supplier_notes (id, relation_id, author_user_id, author_name, body, pinned, attachments, created_at, updated_at)
select 'note-bauparts-uh-audit', 'rel:principal_urban_habitat:bauparts',
       (select u.id from users u where u.id = 'u-sabine-mueller'), U&'Sabine M\00FCller',
       U&'Q2 audit done on site in M\00FCnchen. Report attached.', false,
       '[{"name":"Audit_Q2-2026.pdf","file_url":"/samples/sample-document.pdf"}]',
       timestamptz '2026-06-30 16:00 Europe/Berlin', timestamptz '2026-06-30 16:00 Europe/Berlin'
where exists (select 1 from supplier_relations where id = 'rel:principal_urban_habitat:bauparts')
on conflict (id) do update set attachments = excluded.attachments;

-- == Framework contract PDF ==================================================
update contracts set file_name = 'Framework_FWK-2024-0047.pdf' where ref = 'FWK-2024-0047';

-- == Make the API see the new columns straight away ==========================
notify pgrst, 'reload schema';

-- == Check: expect PB-01 / synced / 1 / 2 / 1 / Framework_FWK-2024-0047.pdf ==
select
  (select team_code from supplier_relations where id = 'rel:principal_urban_habitat:bauparts')       as uh_team_code,
  (select erp_sync_status from supplier_relations where id = 'rel:principal_urban_habitat:bauparts') as uh_erp,
  (select jsonb_array_length(sepa_mandates) from supplier_relations
    where id = 'rel:principal_urban_habitat:bauparts')                                               as uh_sepa,
  (select jsonb_array_length(additional_fields) from supplier_relations
    where id = 'rel:principal_urban_habitat:bauparts')                                               as uh_fields,
  (select jsonb_array_length(attachments) from supplier_notes where id = 'note-bauparts-uh-audit')   as audit_files,
  (select file_name from contracts where ref = 'FWK-2024-0047')                                      as fwk_file;
