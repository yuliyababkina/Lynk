-- LYNK-114 -- Supplier portal: status per principal, reason split.
--
-- Builds on 2026-12-06_contracts_profile.sql; run that one first.
--
-- Schema:
--   supplier_relations
--     status_reason_category  SHARED with the supplier. The category picked when
--                             blocking or setting inactive ("Quality issues",
--                             "Company holidays", "Missing document" ...).
--     status_comment          INTERNAL. The free text that went with it. Never
--                             shown to the supplier.
--     status_automatic        SHARED. True for a block the system set (missing
--                             or expired required document); lifts itself.
--     status_reason           kept as is (legacy, principal side) until a later
--                             cleanup; the app writes category and comment now.
--     group_companies[]       each blocked company gains status_reason_category
--                             (shared); status_reason there stays internal.
--   portal_supplier_relations  new view, the portal-safe projection: only the
--                             columns the supplier may see, plus the blocked
--                             group companies as name + reason category. No
--                             comment, no who/when, no numbers, owner or notes.
--                             security_invoker, so it never widens access.
--
-- Data: the existing reasons are split. Known categories are recognised at the
-- start of the reason; system blocks become "Missing document"; anything else
-- that is blocked or inactive becomes "Other". The old text moves to the
-- internal comment.
--
-- Pure ASCII. Safe to re-run: guarded DDL, updates that only fill empty values,
-- create or replace for the view. Ends with a check row.

-- == Schema ==================================================================
alter table supplier_relations add column if not exists status_reason_category text;
alter table supplier_relations add column if not exists status_comment text;
alter table supplier_relations add column if not exists status_automatic boolean not null default false;

alter table supplier_relations drop constraint if exists supplier_relations_status_reason_category_check;
alter table supplier_relations add constraint supplier_relations_status_reason_category_check
  check (status_reason_category is null or status_reason_category in (
    'Quality issues', 'Compliance violation', 'Payment or fraud suspicion', 'Contract breach',
    'Missing document', 'Company holidays', 'Capacity limit', 'Other'));

-- == Split the existing reasons ==============================================
update supplier_relations
   set status_automatic = true
 where status = 'Blocked' and status_changed_by = 'System' and not status_automatic;

update supplier_relations set status_reason_category = case
    when status_automatic then 'Missing document'
    when status_reason ilike 'Quality issues%' or status_reason ilike '%safety%' then 'Quality issues'
    when status_reason ilike 'Compliance violation%' then 'Compliance violation'
    when status_reason ilike 'Payment or fraud suspicion%' then 'Payment or fraud suspicion'
    when status_reason ilike 'Contract breach%' then 'Contract breach'
    when status_reason ilike 'Company holidays%' or status_reason ilike 'Winter break%' then 'Company holidays'
    when status_reason ilike 'Capacity limit%' then 'Capacity limit'
    else 'Other'
  end
 where status in ('Blocked', 'Inactive') and status_reason_category is null;

-- The old text becomes the internal comment, unless it was only the category.
update supplier_relations
   set status_comment = status_reason
 where status_comment is null
   and status_reason is not null
   and status_reason <> coalesce(status_reason_category, '');

-- Blocked group companies: shared category next to the internal reason.
update supplier_relations r
   set group_companies = (
     select jsonb_agg(
              case when g->>'status' = 'Blocked' and g->>'status_reason_category' is null
                   then g || jsonb_build_object('status_reason_category',
                          case when g->>'status_reason' ilike 'Quality issues%' then 'Quality issues'
                               when g->>'status_reason' ilike 'Compliance violation%' then 'Compliance violation'
                               when g->>'status_reason' ilike 'Payment or fraud suspicion%' then 'Payment or fraud suspicion'
                               when g->>'status_reason' ilike 'Contract breach%' then 'Contract breach'
                               else 'Other' end)
                   else g end
              order by t.ord)
       from jsonb_array_elements(r.group_companies) with ordinality as t(g, ord))
 where jsonb_typeof(r.group_companies) = 'array'
   and jsonb_array_length(r.group_companies) > 0
   and exists (select 1 from jsonb_array_elements(r.group_companies) g
                where g->>'status' = 'Blocked' and g->>'status_reason_category' is null);

-- == Portal-safe projection ==================================================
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

-- == Make the API see the new columns and view straight away =================
notify pgrst, 'reload schema';

-- == Check: expect Quality issues / true / Company holidays / 1 / Quality issues
select
  (select status_reason_category from supplier_relations where id = 'rel:principal_urban_habitat:steinbach') as steinbach_category,
  (select status_automatic from supplier_relations where id = 'rel:principal_urban_habitat:riedel')         as riedel_automatic,
  (select status_reason_category from supplier_relations where id = 'rel:principal_urban_habitat:hoffmann')  as hoffmann_category,
  (select jsonb_array_length(blocked_companies) from portal_supplier_relations
    where id = 'rel:principal_urban_habitat:bauparts')                                                       as bauparts_blocked,
  (select blocked_companies->0->>'reason_category' from portal_supplier_relations
    where id = 'rel:principal_urban_habitat:bauparts')                                                       as bauparts_reason;
