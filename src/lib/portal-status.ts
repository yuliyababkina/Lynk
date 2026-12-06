import type { PortalSupplierRelation } from "@/types";

/**
 * What the supplier portal says about its status with one principal: a badge
 * and one line of text. Built only from the portal-safe projection, so it
 * cannot show the internal comment, who blocked, numbers, owner or notes.
 *
 * Texts are English source strings for t(); vars hold the values. Categories
 * are passed raw and translated by the caller.
 */
export type PortalStatusKind = "onboarding" | "blocked-auto" | "blocked" | "inactive" | "partial" | "active";

export interface PortalStatusText {
  key: string;
  vars?: Record<string, string>;
}

export interface PortalStatus {
  kind: PortalStatusKind;
  badge: PortalStatusText;
  badgeVariant: "critical" | "warning" | "success" | "neutral" | "info";
  /** One line, or one per blocked group company. Empty when all is well. */
  lines: PortalStatusText[];
  tone: "critical" | "warning" | "muted" | null;
  /** The one thing the supplier can do about it. */
  action: "upload" | "chat" | null;
}

type Relation = Pick<
  PortalSupplierRelation,
  "stage" | "status" | "statusUntil" | "statusReasonCategory" | "statusAutomatic" | "blockedCompanies"
>;

/**
 * @param principal  display name of the principal
 * @param today      ISO date; an inactive period that has ended reads as active
 * @param missingDoc name of the supplier's expired or missing required document, if known
 */
export function portalStatus(rel: Relation, principal: string, today: string, missingDoc?: string): PortalStatus {
  const reason = rel.statusReasonCategory ?? "Other";
  if (rel.stage === "prospect") {
    return {
      kind: "onboarding",
      badge: { key: "Onboarding in progress" },
      badgeVariant: "info",
      lines: [{ key: "Complete your profile and upload the requested documents." }],
      tone: null,
      action: null,
    };
  }
  if (rel.status === "Blocked" && rel.statusAutomatic) {
    return {
      kind: "blocked-auto",
      badge: { key: "Blocked" },
      badgeVariant: "critical",
      lines: [
        missingDoc
          ? {
              key: "No new orders. Required document missing: {doc}. Upload a valid document and the block is lifted automatically.",
              vars: { doc: missingDoc },
            }
          : { key: "No new orders. A required document is missing. Upload a valid document and the block is lifted automatically." },
      ],
      tone: "critical",
      action: "upload",
    };
  }
  if (rel.status === "Blocked") {
    return {
      kind: "blocked",
      badge: { key: "Blocked" },
      badgeVariant: "critical",
      lines: [{ key: "No new orders from {principal}. Reason: {reason}. Contact them for details.", vars: { principal, reason } }],
      tone: "critical",
      action: "chat",
    };
  }
  if (rel.status === "Inactive" && (!rel.statusUntil || rel.statusUntil >= today)) {
    return rel.statusUntil
      ? {
          kind: "inactive",
          badge: { key: "Paused until {date}", vars: { date: rel.statusUntil } },
          badgeVariant: "neutral",
          lines: [{ key: "Reason: {reason}. Orders resume automatically on {date}.", vars: { reason, date: rel.statusUntil } }],
          tone: "muted",
          action: null,
        }
      : {
          kind: "inactive",
          badge: { key: "Paused" },
          badgeVariant: "neutral",
          lines: [{ key: "Reason: {reason}.", vars: { reason } }],
          tone: "muted",
          action: null,
        };
  }
  if (rel.blockedCompanies.length > 0) {
    return {
      kind: "partial",
      badge: { key: "Active" },
      badgeVariant: "success",
      lines: rel.blockedCompanies.map((c) => ({
        key: "Blocked for {company} · {reason}",
        vars: { company: c.name, reason: c.reasonCategory },
      })),
      tone: "warning",
      action: "chat",
    };
  }
  return { kind: "active", badge: { key: "Active" }, badgeVariant: "success", lines: [], tone: null, action: null };
}

/**
 * Header banner across all principals: the worst state first. Null when every
 * principal is active (or onboarding).
 */
export function portalBanner(
  statuses: { principal: string; status: PortalStatus }[]
): { tone: "critical" | "warning" | "muted"; items: { principal: string; status: PortalStatus }[] } | null {
  const rank: Partial<Record<PortalStatusKind, number>> = { "blocked-auto": 0, blocked: 0, partial: 1, inactive: 2 };
  const items = statuses.filter((s) => rank[s.status.kind] !== undefined).sort((a, b) => rank[a.status.kind]! - rank[b.status.kind]!);
  if (items.length === 0) return null;
  const worst = rank[items[0].status.kind]!;
  return { tone: worst === 0 ? "critical" : worst === 1 ? "warning" : "muted", items };
}
