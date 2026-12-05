import { STANDARD_DOCUMENT_TYPES } from "./onboarding-documents";
import type {
  AssociateService,
  BankAccount,
  Contract,
  GroupCompany,
  OnboardingCase,
  OnboardingStatus,
  SupplierAssociate,
  SupplierDoc,
  SupplierRelation,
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

/* Warnings ------------------------------------------------------------------ */

export interface ProfileWarnings {
  declined: SupplierDoc[];
  expired: SupplierDoc[];
  /** Required document types with nothing on file. */
  missing: string[];
  expiring: SupplierDoc[];
  renewalUrgent: Contract[];
  /** No approved payout account is valid today. */
  noValidPayout: boolean;
}

/** An account counts today when it is approved and today falls inside its validity. */
export function isValidToday(account: BankAccount, today: string): boolean {
  return (
    account.approvalStatus === "Approved" &&
    (!account.validFrom || account.validFrom <= today) &&
    (!account.validUntil || account.validUntil >= today)
  );
}

/** The one warning line under the orderability line. Status values are the stored ones. */
export function profileWarnings(params: {
  docs: SupplierDoc[];
  contracts: Contract[];
  bankAccounts: BankAccount[] | null;
  today: string;
}): ProfileWarnings {
  const { docs, contracts, bankAccounts, today } = params;
  const onFile = new Set(docs.map((d) => d.documentName));
  return {
    declined: docs.filter((d) => d.status === "rejected-resubmit"),
    expired: docs.filter((d) => d.status === "blocked"),
    missing: STANDARD_DOCUMENT_TYPES.map((d) => d.name).filter((name) => !onFile.has(name)),
    expiring: docs.filter((d) => d.status === "warning-30" || d.status === "warning-60"),
    renewalUrgent: contracts.filter((c) => c.status === "Renewal Urgent"),
    noValidPayout: !(bankAccounts ?? []).some((b) => b.purpose === "Payout" && isValidToday(b, today)),
  };
}

export const hasWarnings = (w: ProfileWarnings) =>
  w.declined.length + w.expired.length + w.missing.length + w.expiring.length + w.renewalUrgent.length > 0 ||
  w.noValidPayout;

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
