-- LYNK-114 -- Second tenant: sign in as Nordwohn AG.
--
-- Builds on 2026-12-06_portal_status.sql; run that one first.
--
-- Schema:
--   users, supplier_docs, contracts, tickets
--     + principal_id   whose person, requirement, contract or task this is.
--                      Every existing row belongs to Urban Habitat (default).
--                      The app shows the signed-in principal its own rows only.
--
-- Data (all for BauParts and Nordwohn AG):
--   users            Jonas Keller, Nordwohn procurement, the Nordwohn user.
--   relation         Nordwohn owner = Jonas Keller (was empty).
--   notes            Jonas Keller pinned note is now linked to his user, so he
--                    can edit and delete it.
--   supplier_docs    Tariff compliance declaration, waiting for review. Nordwohn
--                    requires it and Public Liability Insurance (missing).
--   contracts        framework contract NW-RV-2025-12, active until 31 Dec 2027.
--   tickets          review task for the declaration, assigned to Jonas Keller.
--
-- Pure ASCII. Safe to re-run: guarded DDL, inserts with fixed ids that update
-- on conflict, updates that only fill empty values. Ends with a check row.

-- == Schema ==================================================================
alter table users         add column if not exists principal_id text not null default 'principal_urban_habitat';
alter table supplier_docs add column if not exists principal_id text not null default 'principal_urban_habitat';
alter table contracts     add column if not exists principal_id text not null default 'principal_urban_habitat';
alter table tickets       add column if not exists principal_id text not null default 'principal_urban_habitat';

create index if not exists supplier_docs_principal_idx on supplier_docs (principal_id);
create index if not exists contracts_principal_idx     on contracts (principal_id);
create index if not exists tickets_principal_idx       on tickets (principal_id);

-- == Jonas Keller (Nordwohn) =================================================
insert into users (id, name, email, team, avatar_initials, principal_id)
values ('u-jonas-keller', 'Jonas Keller', 'jonas.keller@nordwohn.de', 'Einkauf Nordwohn', 'JK', 'principal_nordwohn')
on conflict (id) do update set principal_id = excluded.principal_id, team = excluded.team;

update supplier_relations set owner_user_id = 'u-jonas-keller'
 where id = 'rel:principal_nordwohn:bauparts' and owner_user_id is null;

update supplier_notes set author_user_id = 'u-jonas-keller'
 where id = 'note-bauparts-nw-1' and author_user_id is null;

-- == Nordwohn requirement: tariff compliance declaration =====================
insert into supplier_docs (id, supplier_id, supplier_name, trade, document_name, document_category,
                           expiry_date, days_until_expiry, does_not_expire, status, status_note, history,
                           uploaded_by, uploaded_at, check_result, file_url, principal_id)
select 'doc-bauparts-nw-tariff', 'bauparts', 'BauParts GmbH', 'Construction',
       'Tariff compliance declaration', 'Compliance', '31 Dec 2026', 25, false, 'pending-review',
       'BauParts GmbH uploaded the declaration for 2026. It is waiting for your review.',
       '[{"date":"02 Dec 2026","event":"Document uploaded by supplier","actor":"Laura Heinz","type":"upload"}]',
       'Laura Heinz', timestamptz '2026-12-02 10:30 Europe/Berlin', 'Manual review',
       '/samples/sample-document.pdf', 'principal_nordwohn'
where exists (select 1 from suppliers where id = 'bauparts')
on conflict (id) do update set principal_id = excluded.principal_id;

-- == Nordwohn framework contract =============================================
insert into contracts (id, supplier_name, ref, type, annual_value, end_date, renewal_by, notice_period,
                       time_left_label, status, file_name, title, start_date, principal_id)
values ('c-nw-1', 'BauParts GmbH', 'NW-RV-2025-12', 'Framework', 95000, '31 Dec 2027', '30 Sep 2027', '90d',
        '390d left', 'Active', 'Rahmenvertrag_NW-RV-2025-12.pdf', 'Scaffolding services', '01 Jan 2025',
        'principal_nordwohn')
on conflict (id) do update set principal_id = excluded.principal_id, title = excluded.title,
  start_date = excluded.start_date, file_name = excluded.file_name;

-- == Nordwohn task ===========================================================
insert into tickets (id, title, criticality, entity_name, entity_type, age_label, primary_action,
                     source, category, target_id, status, assignee_id, principal_id)
values ('t-nw-1', 'Tariff compliance declaration - review needed', 'high', 'BauParts GmbH', 'Supplier',
        '4 days ago', 'Review', 'compliance-monitoring', 'Document compliance', 'doc-bauparts-nw-tariff',
        'To do', 'u-jonas-keller', 'principal_nordwohn')
on conflict (id) do update set principal_id = excluded.principal_id, assignee_id = excluded.assignee_id;

-- == Make the API see the new columns straight away ==========================
notify pgrst, 'reload schema';

-- == Check: expect principal_nordwohn / u-jonas-keller / 1 / 1 / 1 / 0 =========
select
  (select principal_id from users where id = 'u-jonas-keller')                                   as jonas_principal,
  (select owner_user_id from supplier_relations where id = 'rel:principal_nordwohn:bauparts')    as nw_owner,
  (select count(*) from supplier_docs where principal_id = 'principal_nordwohn')                 as nw_docs,
  (select count(*) from contracts where principal_id = 'principal_nordwohn')                     as nw_contracts,
  (select count(*) from tickets where principal_id = 'principal_nordwohn')                       as nw_tickets,
  (select count(*) from users where principal_id = 'principal_nordwohn' and id <> 'u-jonas-keller') as other_nw_users;
