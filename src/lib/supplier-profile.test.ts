import { describe, expect, it } from "vitest";
import {
  CONTRACT_DAYS_WARN,
  contractDaysLeft,
  contractsNotActive,
  nextExpiry,
  bankApproval,
  canBlock,
  contactPicks,
  contactsByArea,
  docsNeedingReview,
  hasWarnings,
  onboardingStep,
  openTasks,
  orderability,
  pinnedNotes,
  profileIssues,
  profileWarnings,
  runsFromRow,
  servicesForPrincipal,
  withInheritance,
} from "./supplier-profile";
import { PRINCIPAL_ID, SUPPLIER_ASSOCIATES, supplierRelationSeed } from "../data";
import type { BankAccount, Contract, GroupCompany, OnboardingCase, SupplierDoc, SupplierRelation } from "../types";

const TODAY = "2026-12-01";

const gc = (name: string, status = "Active", statusReason: string | null = null): GroupCompany => ({
  name,
  erpSystem: null,
  role: "Creditor",
  creditorNo: null,
  debtorNo: null,
  status,
  statusReason,
  statusReasonCategory: null,
  since: null,
});

const relation = (over: Partial<SupplierRelation> = {}): SupplierRelation => ({
  id: "rel:p:s",
  principalId: PRINCIPAL_ID,
  supplierId: "s",
  stage: "supplier",
  status: "Approved",
  pendingCount: 0,
  changesRequestedCount: 0,
  statusReasonCategory: null,
  statusAutomatic: false,
  blockedCompanies: [],
  statusReason: null,
  statusComment: null,
  statusUntil: null,
  statusChangedBy: null,
  statusChangedAt: null,
  role: "Creditor",
  businessPartnerNo: "4711-0001",
  ownerUserId: "u-sabine-mueller",
  segmentation: null,
  premium: false,
  internalNote: null,
  groupCompanies: [gc("Residential"), gc("Commercial"), gc("Hotels")],
  idNo2: null,
  teamCode: null,
  erpSyncStatus: null,
  erpSyncedAt: null,
  sepaMandates: [],
  additionalFields: [],
  ...over,
});

const doc = (documentName: string, status: SupplierDoc["status"]): SupplierDoc => ({
  id: documentName,
  supplierId: "s",
  supplierName: "S",
  trade: "",
  documentName,
  documentCategory: "",
  expiryDate: "",
  daysUntilExpiry: 0,
  status,
  history: [],
});

const ALL_REQUIRED_VALID = [
  "Certificate of Incorporation",
  "VAT Registration Certificate",
  "Public Liability Insurance",
  "Bank Confirmation Letter",
  "Trade Licence",
].map((n) => doc(n, "valid"));

const payout = (over: Partial<BankAccount> = {}): BankAccount => ({
  purpose: "Payout",
  holder: "S",
  iban: "DE00",
  bic: null,
  bankName: null,
  validFrom: "2020-01-01",
  validUntil: null,
  approvalStatus: "Approved",
  approvals: 2,
  approvalsRequired: 2,
  ...over,
});

describe("the 8 profile states", () => {
  it("1 · approved with one group company blocked (BauParts)", () => {
    const bauparts = supplierRelationSeed(PRINCIPAL_ID, "bauparts")!;
    const o = orderability(bauparts, undefined, TODAY);
    expect(o).toMatchObject({ kind: "partial", orderable: 2, total: 3 });
    expect(o.kind === "partial" && o.blocked.map((g) => [g.name, g.statusReason])).toEqual([
      ["Urban Habitat Hotels GmbH", "Quality issues (ticket QM-2291)"],
    ]);
  });

  it("1 · BauParts has no approved payout account valid today", () => {
    const hq = SUPPLIER_ASSOCIATES.find((a) => a.id === "bauparts-hq")!;
    const w = profileWarnings({ docs: ALL_REQUIRED_VALID, contracts: [], bankAccounts: hq.bankAccounts, today: TODAY });
    expect(w.noValidPayout).toBe(true);
  });

  it("2 · all fine, single branch: orderable for all group companies, no warnings", () => {
    expect(orderability(relation(), undefined, TODAY)).toEqual({ kind: "orderable", total: 3 });
    const w = profileWarnings({ docs: ALL_REQUIRED_VALID, contracts: [], bankAccounts: [payout()], today: TODAY });
    expect(hasWarnings(w)).toBe(false);
  });

  it("3 · blocked manually: reason, by whom, since when", () => {
    const o = orderability(
      relation({ status: "Blocked", statusReason: "Safety violations", statusChangedBy: "Sabine Müller", statusChangedAt: "2026-10-14T07:30:00Z" }),
      undefined,
      TODAY
    );
    expect(o).toEqual({ kind: "blocked", reason: "Safety violations", by: "Sabine Müller", since: "2026-10-14T07:30:00Z", automatic: false });
  });

  it("4 · blocked automatically is marked as such", () => {
    const o = orderability(relation({ status: "Blocked", statusChangedBy: "System" }), undefined, TODAY);
    expect(o.kind === "blocked" && o.automatic).toBe(true);
  });

  it("5 · inactive until a date, and active again once it has passed", () => {
    const inactive = relation({ status: "Inactive", statusUntil: "2027-03-01", statusReason: "Winter break" });
    expect(orderability(inactive, undefined, TODAY)).toMatchObject({ kind: "inactive", until: "2027-03-01", reason: "Winter break" });
    expect(orderability(inactive, undefined, "2027-03-02")).toMatchObject({ kind: "orderable" });
  });

  it("6 · no owner does not affect orderability", () => {
    expect(orderability(relation({ ownerUserId: null }), undefined, TODAY).kind).toBe("orderable");
  });

  it("7 · prospect: onboarding step, and Block is not offered", () => {
    const pending = { status: "Pending" } as OnboardingCase;
    const prospect = relation({ stage: "prospect", groupCompanies: [] });
    expect(orderability(prospect, pending, TODAY)).toEqual({ kind: "prospect", step: 1, total: 5, label: "Invited" });
    expect(canBlock(prospect)).toBe(false);
    expect(canBlock(relation())).toBe(true);
    expect(canBlock(relation({ status: "Blocked" }))).toBe(false);
  });

  it("8 · only required data: no group companies recorded still reads as orderable", () => {
    expect(orderability(relation({ groupCompanies: [] }), undefined, TODAY)).toEqual({ kind: "orderable", total: 0 });
  });
});

describe("onboardingStep", () => {
  it("maps each case status to a step", () => {
    expect(onboardingStep({ status: "In Review" } as OnboardingCase).step).toBe(3);
    expect(onboardingStep({ status: "Contract Sent (Pending Signature)" } as OnboardingCase).step).toBe(4);
    expect(onboardingStep(undefined)).toEqual({ step: 1, total: 5, label: "Invited" });
  });
});

describe("docsNeedingReview — one definition for header, tab badge and lightbox", () => {
  it("counts in review, expiring, expired and missing; not docs waiting for the supplier", () => {
    const docs = [
      doc("Certificate of Incorporation", "pending-review"),
      doc("Public Liability Insurance", "blocked"),
      doc("Trade Licence", "warning-30"),
      doc("VAT Registration Certificate", "rejected-resubmit"),
    ];
    const r = docsNeedingReview(docs);
    expect(r.docs.map((d) => d.documentName)).toEqual(["Certificate of Incorporation", "Public Liability Insurance", "Trade Licence"]);
    expect(r.missing).toEqual(["Bank Confirmation Letter"]);
    expect(r.count).toBe(4);
  });

  it("matches required names loosely (case, a missing suffix)", () => {
    expect(docsNeedingReview([doc("Bank confirmation", "valid")], ["Bank Confirmation Letter"]).missing).toEqual([]);
  });

  it("profileWarnings carries the same count", () => {
    const docs = [doc("Trade Licence", "warning-60"), ...ALL_REQUIRED_VALID.filter((d) => d.documentName !== "Trade Licence")];
    const w = profileWarnings({ docs, contracts: [], bankAccounts: [payout()], today: TODAY });
    expect(w.needsReviewCount).toBe(docsNeedingReview(docs).count);
    expect(w.needsReviewCount).toBe(1);
  });
});

describe("profileIssues", () => {
  const base = (over: Partial<Parameters<typeof profileWarnings>[0]> = {}) =>
    profileWarnings({ docs: ALL_REQUIRED_VALID, contracts: [], bankAccounts: [payout()], today: TODAY, ...over });

  it("lists documents → Compliance, contracts → Contracts, payout → Company, in that order", () => {
    const w = base({
      docs: [doc("Trade Licence", "warning-30")],
      contracts: [{ id: "c1", status: "Renewal Urgent" } as Contract, { id: "c2", status: "Active" } as Contract],
      bankAccounts: [payout({ validUntil: "2026-11-30" })],
    });
    expect(profileIssues(w, false).map((i) => [i.kind, i.target])).toEqual([
      ["documents", "compliance"],
      ["contract", "contracts"],
      ["no-payout", "company"],
    ]);
  });

  it("a pending bank account shows only when a valid payout account exists; prospects get no bank items", () => {
    const pending = base({ bankAccounts: [payout(), payout({ approvalStatus: "Pending" })] });
    expect(profileIssues(pending, false).map((i) => i.kind)).toEqual(["bank-pending"]);
    const none = base({ bankAccounts: [payout({ approvalStatus: "Pending" })] });
    expect(profileIssues(none, false).map((i) => i.kind)).toEqual(["no-payout"]);
    expect(profileIssues(none, true)).toEqual([]);
  });
});

describe("contactPicks", () => {
  const c = (name: string, area: string | null, primary = false) => ({ name, area, primary });
  it("primary first, then Accounting, then Emergency; others left out, nobody twice", () => {
    const list = [c("Wolf", "Management"), c("Hotline", "Emergency"), c("Bauer", "Accounting"), c("Heinz", "Orders & dispatch", true), c("Acc lead", "Accounting", true)];
    expect(contactPicks(list).map((x) => x.name)).toEqual(["Heinz", "Acc lead", "Bauer", "Hotline"]);
  });
  it("handles a branch without contacts", () => {
    expect(contactPicks(null)).toEqual([]);
  });
});

describe("pinnedNotes", () => {
  it("only pinned, newest first", () => {
    const n = (id: string, pinned: boolean, createdAt: string) => ({ id, pinned, createdAt });
    expect(pinnedNotes([n("a", true, "2026-01-01"), n("b", false, "2026-12-01"), n("c", true, "2026-06-01")]).map((x) => x.id)).toEqual(["c", "a"]);
  });
});

describe("bankApproval", () => {
  it("reads four-eyes progress", () => {
    expect(bankApproval(payout({ approvalStatus: "Pending", approvals: 1 }))).toEqual({ status: "Pending", given: 1, required: 2 });
    expect(bankApproval(payout({ approvals: null, approvalsRequired: null }))).toEqual({ status: "Approved", given: 2, required: 2 });
  });
});

describe("servicesForPrincipal", () => {
  it("shows a principal only its own marketplace", () => {
    const hq = SUPPLIER_ASSOCIATES.find((a) => a.id === "bauparts-hq")!;
    expect(servicesForPrincipal(hq.services, PRINCIPAL_ID)).toHaveLength(4);
    expect(servicesForPrincipal(hq.services, "principal_nordwohn").map((s) => s.price)).toEqual([72]);
  });
});

describe("withInheritance", () => {
  const hq = SUPPLIER_ASSOCIATES.find((a) => a.id === "bauparts-hq")!;
  const augsburg = SUPPLIER_ASSOCIATES.find((a) => a.id === "bauparts-augsburg")!;
  const stuttgart = SUPPLIER_ASSOCIATES.find((a) => a.id === "bauparts-stuttgart")!;

  it("fills a branch's empty fields from the head office and marks them", () => {
    const { associate, inherited } = withInheritance(augsburg, hq);
    expect(associate.vatId).toBe("DE289347821");
    expect(associate.street).toBe("Haunstetter Str. 112");
    expect(inherited.has("vatId")).toBe(true);
    expect(inherited.has("email")).toBe(true);
    expect(inherited.has("bankAccounts")).toBe(true);
  });

  it("keeps a branch's own value instead of inheriting it", () => {
    const { associate, inherited } = withInheritance(stuttgart, hq);
    expect(associate.email).toBe("stuttgart@bauparts.de");
    expect(inherited.has("email")).toBe(false);
  });

  it("inherits nothing on the head office", () => {
    expect(withInheritance(hq, hq).inherited.size).toBe(0);
  });
});

describe("contactsByArea", () => {
  it("groups by area with the primary contact first", () => {
    const hq = SUPPLIER_ASSOCIATES.find((a) => a.id === "bauparts-hq")!;
    const groups = contactsByArea(hq.contacts);
    expect(groups.map(([area]) => area)).toEqual(["Orders & dispatch", "Accounting", "Management", "Emergency", "Contracts", "Legal"]);
    expect(groups[0][1][0]).toMatchObject({ name: "Laura Heinz", primary: true });
  });
});

describe("openTasks — sort and cap", () => {
  const tk = (id: string, criticality: "critical" | "high" | "medium" | "low") => ({ id, criticality });
  const list = [tk("m1", "medium"), tk("h1", "high"), tk("c1", "critical"), tk("h2", "high"), tk("l1", "low")];

  it("sorts by priority, keeps order within a priority, shows three", () => {
    const r = openTasks(list, false);
    expect(r.shown.map((x) => x.id)).toEqual(["c1", "h1", "h2"]);
    expect(r.more).toBe(2);
    expect(r.total).toBe(5);
  });

  it("expanded shows all, still sorted", () => {
    expect(openTasks(list, true).shown.map((x) => x.id)).toEqual(["c1", "h1", "h2", "m1", "l1"]);
  });

  it("three or fewer: nothing hidden", () => {
    expect(openTasks(list.slice(0, 3), false).more).toBe(0);
    expect(openTasks([], false)).toEqual({ shown: [], more: 0, total: 0 });
  });
});

describe("runsFromRow", () => {
  it("Remind and Approve run in place", () => {
    expect(runsFromRow({ id: "doc-remind" })).toBe(true);
    expect(runsFromRow({ id: "onb-remind" })).toBe(true);
    expect(runsFromRow({ id: "dgr-final" })).toBe(true);
    expect(runsFromRow({ id: "dgr-endorse" })).toBe(true);
  });
  it("Renew, decisions and disabled actions open the drawer", () => {
    expect(runsFromRow({ id: "contract-renew" })).toBe(false);
    expect(runsFromRow({ id: "onb-accept" })).toBe(false);
    expect(runsFromRow({ id: "dgr-final", disabled: true })).toBe(false);
    expect(runsFromRow(null)).toBe(false);
  });
});

describe("contracts tab", () => {
  it("counts days left from today, negative once ended", () => {
    expect(contractDaysLeft({ endDate: "18 Dec 2026" }, "06 Dec 2026")).toBe(12);
    expect(contractDaysLeft({ endDate: "30 Jun 2026" }, "06 Dec 2026")).toBeLessThan(0);
    expect(contractDaysLeft({ endDate: "" }, "06 Dec 2026")).toBeNull();
  });
  it("warns below 30 days", () => {
    expect(CONTRACT_DAYS_WARN).toBe(30);
  });
  it("badges contracts that are not Active", () => {
    const c = (status: Contract["status"]) => ({ status });
    expect(contractsNotActive([c("Active"), c("Renewal Urgent"), c("Expiring Soon")])).toBe(2);
    expect(contractsNotActive([c("Active")])).toBe(0);
  });
});

describe("compliance tab", () => {
  const doc = (documentName: string, expiryDate: string, doesNotExpire = false) => ({ documentName, expiryDate, doesNotExpire });
  it("names the document that expires next", () => {
    expect(
      nextExpiry([doc("Trade Licence", "30 Jun 2029"), doc("Insurance", "31 Aug 2028"), doc("VAT", "", true)], "06 Dec 2026")
    ).toEqual({ documentName: "Insurance", expiryDate: "31 Aug 2028" });
  });
  it("skips expired, non-expiring and unreadable dates", () => {
    expect(nextExpiry([doc("Old", "10 Jun 2026"), doc("Forever", "01 Jan 2030", true), doc("Odd", "soon")], "06 Dec 2026")).toBeNull();
  });
  it("counts a document expiring today", () => {
    expect(nextExpiry([doc("Today", "06 Dec 2026")], "06 Dec 2026")?.documentName).toBe("Today");
  });
});
