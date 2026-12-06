import { STANDARD_DOCUMENT_TYPES } from "./onboarding-documents";
import { daysBetween } from "./date-phrases";
import { TENANT } from "./principal";
import type { PanelAction, PanelActionId } from "./ticket-panel";
import type {
  AssociateService,
  BankAccount,
  Contract,
  Criticality,
  GroupCompany,
  OnboardingCase,
  OnboardingStatus,
  SupplierAssociate,
  SupplierDoc,
  SupplierRelation,
  Ticket,
} from "@/types";

/*
 * The facts the supplier profile header is built on, as plain functions so
 * every state can be tested without rendering. Wording stays in the UI (it
 * goes through t()); these return data only. `today` is an ISO date
 * (yyyy-mm-dd) so a test can pin it.
 */

export const todayIso = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

/* Onboarding ---------------------------------------------------------------- */

export const ONBOARDING_STEPS = ["Invited", "Application", "Review", "Contract", "Active"] as const;

const STEP_BY_STATUS: Record<OnboardingStatus, number> = {
  Draft: 1,
  Pending: 1,
  Stale: 1,
  Opened: 2,
  "Changes Requested": 2,
  "In Review": 3,
  "Contract Sent (Pending Signature)": 4,
  Accepted: 5,
  Rejected: 3,
};

/** "Onboarding step x of y" for a prospect. Step 1 when there is no case yet. */
export function onboardingStep(c: OnboardingCase | undefined): { step: number; total: number; label: string } {
  const step = c ? STEP_BY_STATUS[c.status] ?? 1 : 1;
  return { step, total: ONBOARDING_STEPS.length, label: ONBOARDING_STEPS[step - 1] };
}

/* Orderability -------------------------------------------------------------- */

export type Orderability =
  /** Approved and every group company active (or none recorded). */
  | { kind: "orderable"; total: number }
  /** Approved, but some group companies are blocked or inactive. */
  | { kind: "partial"; orderable: number; total: number; blocked: GroupCompany[] }
  | { kind: "blocked"; reason: string | null; by: string | null; since: string | null; automatic: boolean }
  | { kind: "inactive"; until: string; reason: string | null; by: string | null }
  | { kind: "prospect"; step: number; total: number; label: string };

/**
 * "Can we order right now?" — one answer combining the relation status, each
 * group company's status, an inactive period and onboarding. An inactive
 * period whose end date has passed counts as active again (decision D: shown,
 * not scheduled).
 */
export function orderability(
  relation: Pick<SupplierRelation, "stage" | "status" | "statusReason" | "statusUntil" | "statusChangedBy" | "statusChangedAt" | "groupCompanies">,
  onboardingCase: OnboardingCase | undefined,
  today: string
): Orderability {
  if (relation.stage === "prospect") return { kind: "prospect", ...onboardingStep(onboardingCase) };
  if (relation.status === "Blocked") {
    return {
      kind: "blocked",
      reason: relation.statusReason,
      by: relation.statusChangedBy,
      since: relation.statusChangedAt,
      automatic: relation.statusChangedBy === "System",
    };
  }
  if (relation.status === "Inactive" && relation.statusUntil && relation.statusUntil >= today) {
    return { kind: "inactive", until: relation.statusUntil, reason: relation.statusReason, by: relation.statusChangedBy };
  }
  const total = relation.groupCompanies.length;
  const blocked = relation.groupCompanies.filter((g) => g.status !== "Active");
  if (blocked.length === 0) return { kind: "orderable", total };
  return { kind: "partial", orderable: total - blocked.length, total, blocked };
}

/** The status lists should show: an inactive period that has ended reads as Approved. */
export function effectiveStatus(
  relation: Pick<SupplierRelation, "status" | "statusUntil">,
  today: string
): SupplierRelation["status"] {
  if (relation.status === "Inactive" && relation.statusUntil && relation.statusUntil < today) return "Approved";
  return relation.status;
}

/** Whether the profile may offer "Block": never for a prospect, nor when already blocked. */
export const canBlock = (relation: Pick<SupplierRelation, "stage" | "status">) =>
  relation.stage !== "prospect" && relation.status !== "Blocked";

/* Documents that need review ---------------------------------------------- */

/**
 * The one definition of "documents need review", used by the header issue
 * line, the Compliance tab badge and the review lightbox counter: in review,
 * expiring, expired, or required and missing. A document sent back to the
 * supplier (update requested) waits for them and is not counted.
 */
export const NEEDS_REVIEW_STATUSES: readonly SupplierDoc["status"][] = ["pending-review", "warning-30", "warning-60", "blocked"];

const sameDocName = (a: string, b: string) => {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  return x === y || x.startsWith(y) || y.startsWith(x);
};

/** Required document types with nothing on file (names compared loosely: case, "Letter" suffix). */
/** What the signed-in principal requires; Urban Habitat uses the standard list. */
export const tenantRequiredDocs = (): string[] => TENANT.requiredDocuments ?? STANDARD_DOCUMENT_TYPES.map((d) => d.name);

export const missingRequiredDocs = (docs: Pick<SupplierDoc, "documentName">[], required: string[] = tenantRequiredDocs()) =>
  required.filter((name) => !docs.some((d) => sameDocName(d.documentName, name)));

export function docsNeedingReview(docs: SupplierDoc[], required?: string[]): { docs: SupplierDoc[]; missing: string[]; count: number } {
  const open = docs.filter((d) => NEEDS_REVIEW_STATUSES.includes(d.status));
  const missing = missingRequiredDocs(docs, required);
  return { docs: open, missing, count: open.length + missing.length };
}

/* Warnings ------------------------------------------------------------------ */

export interface ProfileWarnings {
  /** Documents that need review (see docsNeedingReview). */
  needsReview: SupplierDoc[];
  /** Required document types with nothing on file. */
  missing: string[];
  /** needsReview + missing: the number on the header, the tab badge and the lightbox. */
  needsReviewCount: number;
  renewalUrgent: Contract[];
  /** No approved payout account is valid today. */
  noValidPayout: boolean;
  /** A bank account waits for (four-eyes) approval. */
  pendingBank: boolean;
}

/** An account counts today when it is approved and today falls inside its validity. */
export function isValidToday(account: BankAccount, today: string): boolean {
  return (
    account.approvalStatus === "Approved" &&
    (!account.validFrom || account.validFrom <= today) &&
    (!account.validUntil || account.validUntil >= today)
  );
}

export function profileWarnings(params: {
  docs: SupplierDoc[];
  contracts: Contract[];
  bankAccounts: BankAccount[] | null;
  today: string;
}): ProfileWarnings {
  const { docs, contracts, bankAccounts, today } = params;
  const review = docsNeedingReview(docs);
  return {
    needsReview: review.docs,
    missing: review.missing,
    needsReviewCount: review.count,
    renewalUrgent: contracts.filter((c) => c.status === "Renewal Urgent"),
    noValidPayout: !(bankAccounts ?? []).some((b) => b.purpose === "Payout" && isValidToday(b, today)),
    pendingBank: (bankAccounts ?? []).some((b) => b.approvalStatus === "Pending"),
  };
}

export type IssueTarget = "compliance" | "contracts" | "company";

/** One item of the header issue line: what it is, and which tab it links to. Wording stays in the UI. */
export type ProfileIssue =
  | { kind: "documents"; count: number; target: "compliance" }
  | { kind: "contract"; contract: Contract; target: "contracts" }
  | { kind: "no-payout"; target: "company" }
  | { kind: "bank-pending"; target: "company" };

/**
 * The header issue line, in order. A prospect has no payout account yet, so
 * bank items are left out; a missing payout account outranks a pending one.
 */
export function profileIssues(w: ProfileWarnings, prospect: boolean): ProfileIssue[] {
  const out: ProfileIssue[] = [];
  if (w.needsReviewCount > 0) out.push({ kind: "documents", count: w.needsReviewCount, target: "compliance" });
  for (const contract of w.renewalUrgent) out.push({ kind: "contract", contract, target: "contracts" });
  if (!prospect && w.noValidPayout) out.push({ kind: "no-payout", target: "company" });
  else if (!prospect && w.pendingBank) out.push({ kind: "bank-pending", target: "company" });
  return out;
}

export const hasWarnings = (w: ProfileWarnings) => profileIssues(w, false).length > 0;

/* Contacts ------------------------------------------------------------------ */

/**
 * The people the header Contact popover lists for a branch: the primary
 * contact(s), then Accounting, then Emergency. Each person once.
 */
export function contactPicks<T extends { area: string | null; primary: boolean }>(contacts: T[] | null): T[] {
  const list = contacts ?? [];
  const picks = [
    ...list.filter((c) => c.primary),
    ...list.filter((c) => !c.primary && c.area === "Accounting"),
    ...list.filter((c) => !c.primary && c.area === "Emergency"),
  ];
  return picks.filter((c, i) => picks.indexOf(c) === i);
}

/* Open tasks ---------------------------------------------------------------- */

const PRIORITY: Record<Criticality, number> = { critical: 0, high: 1, medium: 2, low: 3 };

/** At most this many tasks show before "+n more". */
export const OPEN_TASKS_CAP = 3;

/**
 * The Open tasks block: by priority (critical first, ties keep their order),
 * capped at three unless expanded. `more` is how many the cap hides.
 */
export function openTasks<T extends Pick<Ticket, "criticality">>(tickets: T[], expanded: boolean): { shown: T[]; more: number; total: number } {
  const sorted = tickets
    .map((t, i) => ({ t, i }))
    .sort((a, b) => PRIORITY[a.t.criticality] - PRIORITY[b.t.criticality] || a.i - b.i)
    .map((x) => x.t);
  const shown = expanded ? sorted : sorted.slice(0, OPEN_TASKS_CAP);
  return { shown, more: sorted.length - Math.min(sorted.length, OPEN_TASKS_CAP), total: sorted.length };
}

/**
 * Actions a task row runs in place: reminders and approvals. Everything else
 * (Renew, a reason, a decision on an application) opens the ticket drawer on
 * that action. A disabled action (e.g. the second approval by the same
 * person) also opens the drawer, where its note says why.
 */
const ROW_ACTIONS: readonly PanelActionId[] = ["doc-remind", "onb-remind", "dgr-endorse", "dgr-final"];
export const runsFromRow = (action: Pick<PanelAction, "id" | "disabled"> | null) =>
  Boolean(action && !action.disabled && ROW_ACTIONS.includes(action.id));

/* Notes --------------------------------------------------------------------- */

/** Pinned notes, newest first; the header shows the first and "+n more". */
export const pinnedNotes = <T extends { pinned: boolean; createdAt: string }>(notes: T[]) =>
  notes.filter((n) => n.pinned).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

/* Bank accounts -------------------------------------------------------------- */

/** Four-eyes progress, e.g. { status: "Pending", given: 1, required: 2 }. */
export function bankApproval(b: BankAccount): { status: BankAccount["approvalStatus"]; given: number; required: number } {
  const required = b.approvalsRequired ?? 2;
  const given = b.approvals ?? (b.approvalStatus === "Approved" ? required : 0);
  return { status: b.approvalStatus, given, required };
}

/* Services ------------------------------------------------------------------ */

/** A principal only sees the services offered on its own marketplace. */
export const servicesForPrincipal = (services: AssociateService[] | null, principalId: string) =>
  (services ?? []).filter((s) => s.marketplace === principalId);

/* Branches ------------------------------------------------------------------ */

/** Fields a branch inherits from the head office when it leaves them empty. */
export const INHERITABLE_FIELDS = [
  "legalName",
  "legalForm",
  "industry",
  "vatId",
  "taxNumber",
  "registerNo",
  "registerCourt",
  "website",
  "email",
  "correspondenceLanguage",
  "bankAccounts",
] as const satisfies readonly (keyof SupplierAssociate)[];

export type InheritableField = (typeof INHERITABLE_FIELDS)[number];

/**
 * A branch as it should be shown: its own values, with every empty
 * inheritable field filled from the head office and listed in `inherited`.
 * The head office itself (or a single-branch supplier) inherits nothing.
 */
export function withInheritance(
  associate: SupplierAssociate,
  hq: SupplierAssociate | undefined
): { associate: SupplierAssociate; inherited: Set<InheritableField> } {
  const inherited = new Set<InheritableField>();
  if (associate.isHq || !hq) return { associate, inherited };
  const merged: SupplierAssociate = { ...associate };
  for (const field of INHERITABLE_FIELDS) {
    if (associate[field] == null && hq[field] != null) {
      (merged as Record<InheritableField, unknown>)[field] = hq[field];
      inherited.add(field);
    }
  }
  return { associate: merged, inherited };
}

/** Contacts grouped by area, primary first within each area. */
export function contactsByArea<T extends { area: string | null; primary: boolean }>(contacts: T[] | null): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const c of contacts ?? []) {
    const key = c.area ?? "";
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  return [...groups.entries()].map(([area, list]) => [area, [...list].sort((a, b) => Number(b.primary) - Number(a.primary))]);
}

/** Contracts tab: days left show in red from this many days down. */
export const CONTRACT_DAYS_WARN = 30;

/**
 * Days until a contract ends, counted from `today` (display date). Negative
 * once it has ended; null when the end date can't be read.
 */
export function contractDaysLeft(c: Pick<Contract, "endDate">, today: string): number | null {
  return c.endDate ? daysBetween(today, c.endDate) : null;
}

/** Badge on the Contracts tab: contracts that need attention, i.e. are not Active. */
export const contractsNotActive = (contracts: Pick<Contract, "status">[]) =>
  contracts.filter((c) => c.status !== "Active").length;

/** The principal-side reason line: category, then the internal comment if there is one. */
export const reasonLine = (reason: { category: string; comment: string }) =>
  reason.comment.trim() ? `${reason.category} — ${reason.comment.trim()}` : reason.category;

/**
 * Compliance tab heading: the document that expires next, counted from
 * `today` (display date). Documents that don't expire, have no readable date
 * or have already expired are skipped; null when none is left.
 */
export function nextExpiry(
  docs: Pick<SupplierDoc, "documentName" | "expiryDate" | "doesNotExpire">[],
  today: string
): { documentName: string; expiryDate: string } | null {
  let next: { documentName: string; expiryDate: string; days: number } | null = null;
  for (const d of docs) {
    if (d.doesNotExpire || !d.expiryDate) continue;
    const days = daysBetween(today, d.expiryDate);
    if (days === null || days < 0) continue;
    if (!next || days < next.days) next = { documentName: d.documentName, expiryDate: d.expiryDate, days };
  }
  return next && { documentName: next.documentName, expiryDate: next.expiryDate };
}
