-- LYNK-114 -- Supplier profile: Contracts tab.
--
-- Builds on 2026-12-05_profile_internal_sections.sql (contracts.file_name);
-- run that one first.
--
-- Schema:
--   contracts  + title       what the contract covers, shown next to the number
--              + start_date  first day of validity, display date like end_date
--                            ("01 Jul 2024"); the row shows start - end.
--
-- Data:
--   BauParts framework contract FWK-2024-0047 gets its title and start date.
--   Its end date moves from 30 Jun 2026, which has passed, to 18 Dec 2026:
--   the seed already says "12d left" and the renewal ticket says "12 days to
--   expiry", so the contract is meant to be close to expiry, not expired.
--
-- Pure ASCII. Safe to re-run: guarded DDL, updates by ref. Ends with a check row.

-- == Schema ==================================================================
alter table contracts add column if not exists title text;
alter table contracts add column if not exists start_date text;

-- == BauParts framework contract =============================================
update contracts set
  title = 'Scaffolding and site safety Bavaria',
  start_date = '01 Jul 2024',
  end_date = '18 Dec 2026'
 where ref = 'FWK-2024-0047';

-- == Make the API see the new columns straight away ==========================
notify pgrst, 'reload schema';

-- == Check: expect Scaffolding and site safety Bavaria / 01 Jul 2024 / 18 Dec 2026 / Framework_FWK-2024-0047.pdf
select title, start_date, end_date, file_name
  from contracts
 where ref = 'FWK-2024-0047';
