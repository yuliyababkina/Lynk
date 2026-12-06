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
import { todayIso } from "@/lib/supplier-profile";
import type { ActivityEntry, SupplierRelation, User } from "@/types";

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
      reason: string,
      until: string | null,
      entry: Pick<ActivityEntry, "action" | "tone">
    ) => {
      if (!relation) return;
      const patch = {
        status,
        statusReason: reason.trim(),
        statusUntil: until,
        statusChangedBy: currentUser.name,
        statusChangedAt: new Date().toISOString(),
      };
      await setRelationStatusDb(relation.id, patch);
      setRelation({ ...relation, ...patch });
      applyRelationStatus(relation.id, status);
      await log({ ...entry, detail: reason.trim(), kind: "status" });
    },
    [relation, setRelation, currentUser.name, applyRelationStatus, log]
  );

  /** Block with a mandatory reason. Not offered for a prospect. */
  const block = useCallback(
    (reason: string) => changeStatus("Blocked", reason, null, { action: "Supplier blocked", tone: "critical" }),
    [changeStatus]
  );

  /** Unblock (or end an inactive period early), also with a mandatory reason. */
  const unblock = useCallback(
    (reason: string) => changeStatus("Approved", reason, null, { action: "Supplier unblocked", tone: "success" }),
    [changeStatus]
  );

  /** Ends an inactive period before its date, with a reason. */
  const reactivate = useCallback(
    (reason: string) => changeStatus("Approved", reason, null, { action: "Reactivated manually", tone: "success" }),
    [changeStatus]
  );

  /** Inactive until an ISO date (yyyy-mm-dd); after it the profile reads as active again. */
  const setInactive = useCallback(
    (until: string, reason: string) =>
      changeStatus("Inactive", reason, until, { action: `Set inactive until ${until}`, tone: "warning" }),
    [changeStatus]
  );

  /**
   * Blocks or unblocks one group company, with a reason. The others are not
   * affected. Not offered while the whole relation is blocked or inactive.
   */
  const setGroupCompanyStatus = useCallback(
    async (company: string, status: "Active" | "Blocked", reason: string) => {
      if (!relation) return;
      const since = todayIso();
      const groupCompanies = relation.groupCompanies.map((g) =>
        g.name === company
          ? { ...g, status, statusReason: status === "Blocked" ? reason.trim() : null, since: status === "Blocked" ? since : g.since }
          : g
      );
      await setGroupCompaniesDb(relation.id, groupCompanies);
      setRelation({ ...relation, groupCompanies });
      await log({
        action: status === "Blocked" ? `Blocked for ${company}` : `Unblocked for ${company}`,
        detail: reason.trim(),
        tone: status === "Blocked" ? "critical" : "success",
        kind: "status",
      });
    },
    [relation, setRelation, log]
  );
  const blockGroupCompany = useCallback(
    (company: string, reason: string) => setGroupCompanyStatus(company, "Blocked", reason),
    [setGroupCompanyStatus]
  );
  const unblockGroupCompany = useCallback(
    (company: string, reason: string) => setGroupCompanyStatus(company, "Active", reason),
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
