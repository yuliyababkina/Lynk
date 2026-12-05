-- LYNK-114 -- Activity & notes timeline (supplier profile, principal view).
--
-- Builds on 2026-12-01_supplier_profile.sql; run that one first.
--
-- Schema:
--   supplier_notes   new. Internal notes on one relation (principal x supplier).
--                    Principal-internal: supplier portal code never selects it.
--                    author_user_id is set when the author is one of our users;
--                    author_name is stored as written at insert time, because
--                    an author can be a person of another principal (Nordwohn) or
--                    someone without a users row. Soft delete via deleted_at.
--   activity_log     kind gains "system". tone becomes the status token set
--                    critical | warning | success | medium | low (was
--                    danger | warning | success | neutral); the timeline dot
--                    colour is read from tone, never from the text.
--
-- Data:
--   supplier_relations.internal_note moves into supplier_notes as a pinned note.
--   The column stays until a later cleanup.
--   BauParts (Urban Habitat): pinned note by Sabine Mueller, note by Lukas Hoffmann.
--   BauParts (Nordwohn): pinned note by Jonas Keller.
--
-- Run in the Supabase SQL editor. Safe to re-run: guarded DDL, idempotent
-- updates, inserts that skip rows already there.

-- == Schema ==================================================================
create table if not exists supplier_notes (
  id text primary key default gen_random_uuid()::text,
  relation_id text not null references supplier_relations(id) on delete cascade,
  author_user_id text references users(id) on delete set null,
  author_name text not null,
  body text not null,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists supplier_notes_relation_idx
  on supplier_notes (relation_id, created_at desc);

alter table supplier_notes enable row level security;
drop policy if exists "anon full access" on supplier_notes;
create policy "anon full access" on supplier_notes for all using (true) with check (true);

-- Drop every check on tone or kind, whatever its name: re-running an
-- "add column if not exists ... check (...)" adds the check again as
-- activity_log_tone_check1, _check2 ..., and those still hold the old values.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
     where conrelid = 'activity_log'::regclass and contype = 'c'
       and (pg_get_constraintdef(oid) ilike '%tone%' or pg_get_constraintdef(oid) ilike '%kind%')
  loop
    execute format('alter table activity_log drop constraint %I', c.conname);
  end loop;
end $$;

-- kind: add "system"
alter table activity_log add column if not exists kind text;
alter table activity_log drop constraint if exists activity_log_kind_check;
alter table activity_log add constraint activity_log_kind_check
  check (kind in ('status','document','data','system'));

-- tone: status token set. Drop the old check first so the backfill can write.
alter table activity_log drop constraint if exists activity_log_tone_check;
update activity_log set tone = 'critical' where tone = 'danger';
update activity_log set tone = 'low'      where tone = 'neutral';
-- Reminders, notifications and set-inactive are warning (they were seeded as
-- neutral or danger before the token set existed).
update activity_log set tone = 'warning'
 where action in ('Manual compliance reminder sent',
                  '30-day auto-notification sent for ISO 9001',
                  'Contract renewal reminder triggered')
    or action like 'Set inactive until %';
-- Data changes without a stronger tone (a request stays warning) are medium.
update activity_log set tone = 'medium'
 where kind = 'data' and (tone is null or tone = 'low');
-- Remaining supplier history without a kind is system activity.
update activity_log set kind = 'system' where supplier_id is not null and kind is null;
update activity_log set tone = 'low'    where supplier_id is not null and tone is null;
alter table activity_log add constraint activity_log_tone_check
  check (tone in ('critical','warning','success','medium','low'));

-- == Notes ===================================================================
-- Seeded notes have fixed ids, so a re-run skips them.
insert into supplier_notes (id, relation_id, author_user_id, author_name, body, pinned, created_at, updated_at)
select v.id, v.relation_id, (select u.id from users u where u.id = v.author_user_id),
       v.author_name, v.body, v.pinned, v.created_at, v.created_at
from (values
  ('note-bauparts-uh-1', 'rel:principal_urban_habitat:bauparts', 'u-sabine-mueller', U&'Sabine M\00FCller',
    'Preferred partner for scaffolding in the Munich area. Framework renewal in negotiation.', true,
    timestamptz '2026-10-15 10:00 Europe/Berlin'),
  ('note-bauparts-uh-2', 'rel:principal_urban_habitat:bauparts', null, 'Lukas Hoffmann',
    'Duplicate business partner 4711-0091 was merged into this record.', false,
    timestamptz '2026-09-12 14:30 Europe/Berlin'),
  ('note-bauparts-nw-1', 'rel:principal_nordwohn:bauparts', null, 'Jonas Keller',
    'Only scaffolding orders.', true,
    timestamptz '2026-11-02 09:15 Europe/Berlin')
) as v(id, relation_id, author_user_id, author_name, body, pinned, created_at)
where exists (select 1 from supplier_relations r where r.id = v.relation_id)
on conflict (id) do nothing;

-- The internal note of any other relation moves over as a pinned note by its owner.
insert into supplier_notes (id, relation_id, author_user_id, author_name, body, pinned, created_at, updated_at)
select 'note-migrated-' || r.id, r.id, r.owner_user_id, coalesce(u.name, 'Unknown'),
       r.internal_note, true, r.created_at, r.created_at
from supplier_relations r
left join users u on u.id = r.owner_user_id
where coalesce(trim(r.internal_note), '') <> ''
  and r.id not in ('rel:principal_urban_habitat:bauparts', 'rel:principal_nordwohn:bauparts')
on conflict (id) do nothing;

-- == Make the API see the new table straight away ============================
notify pgrst, 'reload schema';

-- == Check: expect 3 / 2 / 0 / 0 =============================================
select
  (select count(*) from supplier_notes
    where relation_id in ('rel:principal_urban_habitat:bauparts','rel:principal_nordwohn:bauparts')
      and deleted_at is null)                                                       as bauparts_notes,
  (select count(*) from supplier_notes
    where relation_id in ('rel:principal_urban_habitat:bauparts','rel:principal_nordwohn:bauparts')
      and pinned and deleted_at is null)                                            as bauparts_pinned,
  (select count(*) from activity_log
    where tone is not null and tone not in ('critical','warning','success','medium','low')) as bad_tones,
  (select count(*) from activity_log where supplier_id is not null and kind is null) as without_kind;
