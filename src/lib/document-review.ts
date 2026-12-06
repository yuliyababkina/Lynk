import type { DocDisplayStatus } from "@/lib/document-status";
import type { ActivityEntry, ComplianceEvent, SupplierDoc } from "@/types";

/**
 * Document review lightbox: which decisions a document allows, what each one
 * writes, and where the review goes next. Pure, so the rules are tested apart
 * from the Dialog.
 */

/** Reasons for "Request update". The reason is shared with the supplier. */
export const UPDATE_REASONS = [
  "Document expired",
  "Wrong document type",
  "Unreadable or incomplete",
  "Data does not match company data",
  "Missing signature or stamp",
  "Other",
] as const;

/** Reasons for "Reject". Final: the supplier cannot resubmit this file. */
export const REJECT_REASONS = [
  "Forged or manipulated",
  "Issued to another company",
  "Not accepted under our policy",
  "Other",
] as const;

export type DocDecision =
  | { kind: "approve" }
  | { kind: "request-update"; reason: string; message?: string; due?: string }
  | { kind: "reject"; reason: string; comment?: string }
  | { kind: "request-upload"; message?: string; due?: string };

/**
 * What the sticky decision bar offers:
 *   decide   Reject · Request update · Approve
 *   approved "No decision needed" + Request update
 *   missing  Request upload
 *   waiting  the ball is with the supplier, no action
 *   none     view only (file preview outside the review)
 */
export type ReviewBar = "decide" | "approved" | "missing" | "waiting" | "none";

export function reviewBar(status: DocDisplayStatus): ReviewBar {
  switch (status) {
    case "valid":
      return "approved";
    case "missing":
      return "missing";
    case "rejected-resubmit":
    case "rejected":
    case "upload-requested":
      return "waiting";
    default:
      return "decide";
  }
}

export interface ApprovalStep {
  /** Which approval this click gives: 1 for a single approval or the first of two. */
  step: 1 | 2;
  /** Two approvals needed (four-eyes). */
  fourEyes: boolean;
  /** The viewer gave the first approval, so a second person has to approve. */
  blockedBySelf: boolean;
}

export function approvalStep(doc: Pick<SupplierDoc, "requiresFourEyes" | "firstApprovedBy">, userId: string): ApprovalStep {
  const fourEyes = Boolean(doc.requiresFourEyes);
  const step = fourEyes && doc.firstApprovedBy ? 2 : 1;
  return { step, fourEyes, blockedBySelf: fourEyes && doc.firstApprovedBy === userId };
}

export type DocReviewPatch = Pick<SupplierDoc, "status" | "history" | "checkResult" | "firstApprovedBy" | "firstApprovedAt">;

export interface DecisionOutcome {
  patch: DocReviewPatch;
  activity: Pick<ActivityEntry, "action" | "detail" | "tone" | "kind">;
  /** English source string for t(), with {doc} as the placeholder. */
  message: string;
  /** A four-eyes document got its second approval: the data change it backs is approved too. */
  completesDataChange: boolean;
}

/** "05 Feb 2026", the format the seeded history uses. */
export function historyDate(now: Date): string {
  return now.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/**
 * What a decision writes to the document and the activity log. Throws when the
 * decision is not allowed (second approval by the first approver, missing reason).
 */
export function decide(
  doc: SupplierDoc,
  decision: DocDecision,
  actor: { id: string; name: string },
  now: Date
): DecisionOutcome {
  const date = historyDate(now);
  const event = (e: Omit<ComplianceEvent, "date" | "actor">): ComplianceEvent[] => [
    ...doc.history,
    { date, actor: actor.name, ...e },
  ];
  const keep = { firstApprovedBy: doc.firstApprovedBy, firstApprovedAt: doc.firstApprovedAt };
  const cleared = { firstApprovedBy: undefined, firstApprovedAt: undefined };
  const name = doc.documentName;

  switch (decision.kind) {
    case "approve": {
      const { step, fourEyes, blockedBySelf } = approvalStep(doc, actor.id);
      if (blockedBySelf) throw new Error("The first approver cannot give the second approval.");
      if (fourEyes && step === 1) {
        return {
          patch: {
            status: doc.status,
            history: event({ event: "First approval", type: "first-approval" }),
            checkResult: `First approval by ${actor.name}`,
            firstApprovedBy: actor.id,
            firstApprovedAt: now.toISOString(),
          },
          activity: { action: `First approval for ${name}`, detail: null, tone: "success", kind: "document" },
          message: "{doc}: first approval saved, waiting for a second person.",
          completesDataChange: false,
        };
      }
      return {
        patch: {
          status: "valid",
          history: event({ event: fourEyes ? "Approved (second approval)" : "Approved", type: "approved" }),
          checkResult: fourEyes ? "Four-eyes approval complete" : "Manual review passed",
          ...keep,
        },
        activity: { action: `Document approved: ${name}`, detail: null, tone: "success", kind: "document" },
        message: "{doc} approved.",
        completesDataChange: fourEyes && Boolean(doc.dataChangeId),
      };
    }
    case "request-update": {
      if (!decision.reason) throw new Error("A reason is required.");
      return {
        patch: {
          status: "rejected-resubmit",
          history: event({
            event: "Update requested",
            type: "update-requested",
            reason: decision.reason,
            ...(decision.message ? { comment: decision.message } : {}),
          }),
          checkResult: `Requested: ${decision.reason}`,
          ...cleared,
        },
        activity: { action: `Update requested for ${name}`, detail: decision.reason, tone: "warning", kind: "document" },
        message: "Update requested for {doc}. The supplier got a task.",
        completesDataChange: false,
      };
    }
    case "reject": {
      if (!decision.reason) throw new Error("A reason is required.");
      return {
        patch: {
          status: "rejected",
          history: event({
            event: "Rejected",
            type: "rejected",
            reason: decision.reason,
            ...(decision.comment ? { comment: decision.comment } : {}),
          }),
          checkResult: `Rejected: ${decision.reason}`,
          ...cleared,
        },
        activity: { action: `Document rejected: ${name}`, detail: decision.reason, tone: "critical", kind: "document" },
        message: "{doc} rejected.",
        completesDataChange: false,
      };
    }
    case "request-upload":
      return {
        patch: {
          status: "upload-requested",
          history: event({
            event: "Upload requested",
            type: "upload-requested",
            ...(decision.message ? { comment: decision.message } : {}),
          }),
          checkResult: "Requested from supplier",
          ...cleared,
        },
        activity: { action: `Upload requested for ${name}`, detail: null, tone: "warning", kind: "document" },
        message: "Upload requested for {doc}.",
        completesDataChange: false,
      };
  }
}

/**
 * Auto-advance: the next document after `from` that still needs a decision,
 * wrapping around, never `from` itself. -1 when nothing is left.
 */
export function nextToReview<T>(items: readonly T[], from: number, needs: (item: T) => boolean): number {
  const n = items.length;
  for (let k = 1; k < n; k++) {
    const i = (from + k) % n;
    if (needs(items[i])) return i;
  }
  return -1;
}
