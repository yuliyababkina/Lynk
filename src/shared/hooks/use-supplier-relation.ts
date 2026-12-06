import { useCallback, useEffect, useState } from "react";
import { useLynkData } from "@/lib/lynk-data-context";
import {
  fetchSupplierRelationDb,
  insertSupplierActivityDb,
  setGroupCompaniesDb,
  setRelationClassificationDb,
  setRelationOwnerDb,
  setRelationStatusDb,
} from "@/lib/db";
import { PRINCIPAL_ID } from "@/data";
import { reasonLine, todayIso } from "@/lib/supplier-profile";
import type { ActivityEntry, StatusReason, SupplierRelation, User } from "@/types";

/**
 * The tenant principal's full relation with one supplier — principal-internal
 * fields included — and the profile's quick actions on it. Principal screens
 * only: the supplier portal never calls this, so internal data is never loaded
 * there.
 *
 * Every action writes the relation, adds an entry to the supplier's history
 * (who, why, when), and updates the lists that show the status.
 */
export function useSupplierRelation(supplierId: string) {
  const { suppliers, currentUser, users, applyRelationStatus, appendSupplierActivity } = useLynkData();
  /* Keyed by supplier, so "loading" is simply "what we hold is for another
     supplier (or nothing yet)" — no state reset inside the effect. */
  const [loaded, setLoaded] = useState<{ supplierId: string; relation: SupplierRelation | null } | null>(null);
  const loading = loaded?.supplierId !== supplierId;
  const relation = loading ? null : loaded.relation;
  const setRelation = useCallback(
    (next: SupplierRelation) => setLoaded({ supplierId, relation: next }),
    [supplierId]
  );

  useEffect(() => {
    let cancelled = false;
    fetchSupplierRelationDb(PRINCIPAL_ID, supplierId)
      .then((r) => {
        if (!cancelled) setLoaded({ supplierId, relation: r });
      })
      .catch((e) => {
        console.error(e);
        if (!cancelled) setLoaded({ supplierId, relation: null });
      });
    return () => {
      cancelled = true;
    };
  }, [supplierId]);

  const supplierName = suppliers.find((s) => s.id === supplierId)?.name ?? supplierId;

  const log = useCallback(
    async (entry: Pick<ActivityEntry, "action" | "detail" | "tone" | "kind">) => {
      const stored = await insertSupplierActivityDb({
        ...entry,
        supplierId,
        principalId: PRINCIPAL_ID,
        occurredAt: new Date().toISOString(),
        actor: currentUser.name,
        entityName: supplierName,
      });
      appendSupplierActivity(stored);
    },
    [supplierId, supplierName, currentUser.name, appendSupplierActivity]
  );

  const changeStatus = useCallback(
    async (
      status: SupplierRelation["status"],
      reason: StatusReason,
      until: string | null,
      entry: Pick<ActivityEntry, "action" | "tone">
    ) => {
      if (!relation) return;
      const comment = reason.comment.trim();
      // Unblocking needs a reason too, but it is internal: nothing is shared once active.
      const shared = status === "Approved" ? null : reason.category;
      const patch = {
        status,
        statusReason: reasonLine(reason),
        statusReasonCategory: shared,
        statusComment: comment || null,
        statusAutomatic: false,
        statusUntil: until,
        statusChangedBy: currentUser.name,
        statusChangedAt: new Date().toISOString(),
      };
      await setRelationStatusDb(relation.id, patch);
      setRelation({ ...relation, ...patch });
      applyRelationStatus(relation.id, status);
      await log({ ...entry, detail: reasonLine(reason), kind: "status" });
    },
    [relation, setRelation, currentUser.name, applyRelationStatus, log]
  );

  /** Block with a mandatory reason category. Not offered for a prospect. */
  const block = useCallback(
    (reason: StatusReason) => changeStatus("Blocked", reason, null, { action: "Supplier blocked", tone: "critical" }),
    [changeStatus]
  );

  /** Unblock (or end an inactive period early), also with a mandatory reason. */
  const unblock = useCallback(
    (reason: StatusReason) => changeStatus("Approved", reason, null, { action: "Supplier unblocked", tone: "success" }),
    [changeStatus]
  );

  /** Ends an inactive period before its date, with a reason. */
  const reactivate = useCallback(
    (reason: StatusReason) => changeStatus("Approved", reason, null, { action: "Reactivated manually", tone: "success" }),
    [changeStatus]
  );

  /** Inactive until an ISO date (yyyy-mm-dd); after it the profile reads as active again. */
  const setInactive = useCallback(
    (until: string, reason: StatusReason) =>
      changeStatus("Inactive", reason, until, { action: `Set inactive until ${until}`, tone: "warning" }),
    [changeStatus]
  );

  /**
   * Blocks or unblocks one group company, with a reason. The others are not
   * affected. Not offered while the whole relation is blocked or inactive.
   */
  const setGroupCompanyStatus = useCallback(
    async (company: string, status: "Active" | "Blocked", reason: StatusReason) => {
      if (!relation) return;
      const since = todayIso();
      const blocked = status === "Blocked";
      const groupCompanies = relation.groupCompanies.map((g) =>
        g.name === company
          ? {
              ...g,
              status,
              statusReason: blocked ? reasonLine(reason) : null,
              statusReasonCategory: blocked ? reason.category : null,
              since: blocked ? since : g.since,
            }
          : g
      );
      await setGroupCompaniesDb(relation.id, groupCompanies);
      setRelation({
        ...relation,
        groupCompanies,
        blockedCompanies: groupCompanies
          .filter((g) => g.status === "Blocked")
          .map((g) => ({ name: g.name, reasonCategory: g.statusReasonCategory ?? "Other" })),
      });
      await log({
        action: blocked ? `Blocked for ${company}` : `Unblocked for ${company}`,
        detail: reasonLine(reason),
        tone: blocked ? "critical" : "success",
        kind: "status",
      });
    },
    [relation, setRelation, log]
  );
  const blockGroupCompany = useCallback(
    (company: string, reason: StatusReason) => setGroupCompanyStatus(company, "Blocked", reason),
    [setGroupCompanyStatus]
  );
  const unblockGroupCompany = useCallback(
    (company: string, reason: StatusReason) => setGroupCompanyStatus(company, "Active", reason),
    [setGroupCompanyStatus]
  );

  /** Segmentation, premium, ID no. 2 and team code; the changed fields are logged. */
  const updateClassification = useCallback(
    async (patch: Pick<SupplierRelation, "segmentation" | "premium" | "idNo2" | "teamCode">) => {
      if (!relation) return;
      const show = (v: string | boolean | null) => (v === null || v === "" ? "—" : typeof v === "boolean" ? (v ? "Yes" : "No") : v);
      const labels: Record<keyof typeof patch, string> = {
        segmentation: "Segmentation",
        premium: "Premium",
        idNo2: "ID no. 2",
        teamCode: "Team code",
      };
      const changed = (Object.keys(labels) as (keyof typeof patch)[]).filter((k) => relation[k] !== patch[k]);
      if (changed.length === 0) return;
      await setRelationClassificationDb(relation.id, patch);
      setRelation({ ...relation, ...patch });
      await log({
        action: "Classification updated",
        detail: changed.map((k) => `${labels[k]}: ${show(relation[k])} → ${show(patch[k])}`).join(" · "),
        tone: "medium",
        kind: "data",
      });
    },
    [relation, setRelation, log]
  );

  /** Assigns the owning person (never a team), or clears it with null. */
  const assignOwner = useCallback(
    async (userId: string | null) => {
      if (!relation) return;
      await setRelationOwnerDb(relation.id, userId);
      setRelation({ ...relation, ownerUserId: userId });
      const owner: User | undefined = users.find((u) => u.id === userId);
      await log({
        action: owner ? `Owner set to ${owner.name}` : "Owner removed",
        detail: null,
        tone: "medium",
        kind: "data",
      });
    },
    [relation, setRelation, users, log]
  );

  /** Asks the supplier to update parts of its data; recorded in the history (LYNK-30). */
  const requestDataUpdate = useCallback(
    (sections: string[], message: string) =>
      log({
        action: "Data update requested",
        detail: [sections.join(", "), message.trim()].filter(Boolean).join(" · "),
        tone: "medium",
        kind: "data",
      }),
    [log]
  );

  return {
    relation,
    loading,
    block,
    unblock,
    reactivate,
    setInactive,
    blockGroupCompany,
    unblockGroupCompany,
    updateClassification,
    assignOwner,
    requestDataUpdate,
  };
}
