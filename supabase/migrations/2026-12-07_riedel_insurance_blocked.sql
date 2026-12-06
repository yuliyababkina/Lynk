-- LYNK-114 -- Scenario "Blocked automatically": Riedel Fertigungen.
--
-- Builds on 2026-12-07_healthy_supplier.sql; run that one first.
--
-- No schema change. Riedel is blocked automatically for an expired Public
-- Liability Insurance, but the document itself was set to valid in an earlier
-- demo (the uploaded renewal was accepted, so the slot is empty while the
-- expiry date stayed 10 Jun 2026). This puts it back the way the seed has it:
--   doc-001  status blocked, the renewal of 13 Jun 2026 waiting for review
--            again (the status note already says so). History unchanged.
--   t1       the task for it is open again.
-- The portal then names the document in the automatic block text.
--
-- Pure ASCII. Safe to re-run: updates by id. Ends with a check row.

update supplier_docs set
  status = 'blocked',
  renewal = '{"fileName":"riedel_liability_renewal_2026.pdf","fileSize":"1.2 MB","uploadedAt":"13 Jun 2026, 09:44","uploadedBy":"Petra Riedel"}'
 where id = 'doc-001';

update tickets set status = 'To do', resolved = false, resolved_at = null
 where id = 't1';

-- == Check: expect blocked / riedel_liability_renewal_2026.pdf / To do ========
select
  (select status from supplier_docs where id = 'doc-001')                   as riedel_insurance,
  (select renewal->>'fileName' from supplier_docs where id = 'doc-001')     as riedel_renewal,
  (select status from tickets where id = 't1')                              as riedel_task;
