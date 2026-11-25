/*
 * Story-only fixtures for Custom/Ticket Drawer. Not imported by the app.
 *
 * One realistic record per ticket-panel state (src/lib/ticket-panel.ts), each
 * with the ticket that points at it, so the stories render the panel exactly as
 * the app does: the real TicketDrawer resolves the ticket against this data via
 * resolveTicketTarget and builds its model with buildPanelModel.
 *
 * Dates are computed from today, so "in 54 days", "9 days ago" and the
 * overdue / due rules read the same whenever Storybook is opened. A plain .ts
 * file on purpose: check:custom only inspects .tsx files in this folder.
 */
import type {
  Contract,
  DataGovernanceRequest,
  DocStatus,
  OnboardingCase,
  OnboardingStatus,
  Supplier,
  SupplierDoc,
  Ticket,
} from "@/types";
import { STANDARD_DOCUMENT_TYPES } from "@/lib/onboarding-documents";

/* ── Dates ────────────────────────────────────────────────────────────── */

const DAY = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A display date ("25 Nov 2026") `offset` days from today (UTC, like the app's clock). */
export function day(offset: number): string {
  const d = new Date(Date.now() + offset * DAY);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/* ── Fixture shape ────────────────────────────────────────────────────── */

export interface TicketFixture {
  ticket: Ticket;
  docs: SupplierDoc[];
  contracts: Contract[];
  dataGovernanceRequests: DataGovernanceRequest[];
  onboardingCases: OnboardingCase[];
  suppliers: Supplier[];
}

export const FIXTURE_TYPES = ["Compliance", "Data Governance", "Onboarding", "Contracts", "No record"] as const;
export type FixtureType = (typeof FIXTURE_TYPES)[number];

/** Every state per type, in the order the stories list them. */
export const FIXTURE_STATES = {
  Compliance: ["warning-60", "warning-30", "pending-review", "rejected-resubmit", "blocked", "valid"],
  "Data Governance": [
    "Awaiting Review",
    "Awaiting Review — standard risk",
    "Endorsed — Awaiting 2nd Approval",
    "Approved",
    "Rejected",
  ],
  Onboarding: [
    "Pending",
    "Opened",
    "Stale",
    "In Review — all documents valid",
    "In Review — missing or rejected documents",
    "Changes Requested",
    "Contract Sent (Pending Signature)",
    "Accepted",
    "Rejected",
    "Draft",
  ],
  Contracts: [
    "Renewal Urgent",
    "Expiring Soon",
    "Expiring Soon — decision overdue",
    "Renewal in Progress",
    "Opted Out",
    "Active",
  ],
  "No record": ["Linked record not found", "Profile task"],
} as const satisfies Record<FixtureType, readonly string[]>;

export type FixtureState = (typeof FIXTURE_STATES)[FixtureType][number];

/** Every state as one flat list, for the Playground's `state` control. */
export const ALL_FIXTURE_STATES: FixtureState[] = Object.values(FIXTURE_STATES).flat();

export interface FixtureOptions {
  type: FixtureType;
  state: FixtureState;
  /** Data Governance, endorsed: the first review was given by the current user. */
  endorsedByMe?: boolean;
  /** The ticket points at a record that is not in the data: "Linked record not found". */
  recordMissing?: boolean;
  /** Id of the person using the app (LynkData's currentUser). */
  currentUserId: string;
}

const EMPTY = { docs: [], contracts: [], dataGovernanceRequests: [], onboardingCases: [], suppliers: [] };

/* ── Suppliers ────────────────────────────────────────────────────────── */

function supplier(id: string, name: string, stage: Supplier["stage"], patch: Partial<Supplier> = {}): Supplier {
  return {
    id,
    name,
    stage,
    woSystem: "Unknown",
    relationshipId: `rel-${id}`,
    trade: "Plumbing",
    region: "Bavaria",
    compliance: stage === "prospect" ? "—" : "Action Required",
    rating: stage === "prospect" ? null : 4.4,
    openTickets: 1,
    contacts: [],
    regionsServed: [],
    capabilities: [],
    lastActive: day(-1),
    ...patch,
  };
}

/* ── Compliance ───────────────────────────────────────────────────────── */

const STEINBACH = supplier("s-steinbach", "Steinbach Bau GmbH", "supplier", { trade: "Construction" });

function complianceFixture(state: DocStatus): TicketFixture {
  const base: SupplierDoc = {
    id: `doc-${state}`,
    supplierId: STEINBACH.id,
    supplierName: STEINBACH.name,
    trade: STEINBACH.trade,
    documentName: "Public Liability Insurance",
    documentCategory: "Insurance",
    issuingInstitution: "Allianz Versicherungs-AG",
    documentType: "Insurance Policy",
    expiryDate: day(54),
    daysUntilExpiry: 54,
    status: state,
    history: [{ date: day(-310), event: "Document verified", actor: "Sabine Müller", type: "verified" }],
  };
  const ticket: Ticket = {
    id: `t-doc-${state}`,
    title: "Public Liability Insurance — expiring in 54 days",
    criticality: "medium",
    entityName: STEINBACH.name,
    entityType: "Supplier",
    ageLabel: "3 days ago",
    primaryAction: "Remind",
    source: "compliance-monitoring",
    category: "Document compliance",
    targetId: base.id,
  };

  let doc = base;
  switch (state) {
    case "warning-60":
      doc = {
        ...base,
        history: [...base.history, { date: day(-6), event: "60-day expiry warning triggered", actor: "System", type: "warning" }],
      };
      break;
    case "warning-30":
      doc = {
        ...base,
        documentName: "Trade Licence",
        documentCategory: "Legal",
        issuingInstitution: "Chamber of Commerce Munich",
        documentType: "Licence",
        expiryDate: day(24),
        daysUntilExpiry: 24,
        autoNotified: day(-6),
        history: [
          ...base.history,
          { date: day(-36), event: "60-day expiry warning triggered", actor: "System", type: "warning" },
          { date: day(-6), event: "30-day auto-notification sent to supplier portal", actor: "System", type: "notification" },
        ],
      };
      ticket.title = "Trade Licence — 30-day auto-notification sent";
      ticket.criticality = "high";
      break;
    case "pending-review":
      doc = {
        ...base,
        expiryDate: day(12),
        daysUntilExpiry: 12,
        renewal: {
          fileName: "public-liability-insurance-2027.pdf",
          fileSize: "1.4 MB",
          uploadedAt: day(-1),
          uploadedBy: "Markus Steinbach",
          validUntil: day(377),
        },
        history: [
          ...base.history,
          { date: day(-1), event: "Renewal uploaded", actor: "Markus Steinbach", type: "upload" },
        ],
      };
      ticket.title = "Public Liability Insurance — renewal awaiting review";
      ticket.criticality = "high";
      ticket.primaryAction = "Review";
      ticket.ageLabel = "1 day ago";
      break;
    case "rejected-resubmit":
      doc = {
        ...base,
        documentName: "Conflict Minerals Declaration",
        documentCategory: "Legal",
        issuingInstitution: undefined,
        documentType: "Declaration",
        expiryDate: day(18),
        daysUntilExpiry: 18,
        history: [
          ...base.history,
          { date: day(-14), event: "Renewal uploaded", actor: "Markus Steinbach", type: "upload" },
          { date: day(-12), event: "Rejected — missing signature page", actor: "Sabine Müller", type: "blocked" },
        ],
      };
      ticket.title = "Conflict Minerals Declaration — rejected, resubmission pending";
      ticket.criticality = "critical";
      ticket.primaryAction = "Escalate";
      ticket.ageLabel = "12 days ago";
      break;
    case "valid":
      // No ticket is raised on a valid document; this is one that was settled
      // after its ticket went up (seen in live data).
      ticket.title = "ISO 9001 Certificate — expiring in 30 days";
      doc = {
        ...base,
        documentName: "ISO 9001 Certificate",
        documentCategory: "Certification",
        issuingInstitution: "TÜV SÜD",
        documentType: "Standard / ISO Certificate",
        expiryDate: day(395),
        daysUntilExpiry: 395,
        history: [...base.history, { date: day(-2), event: "Renewal accepted", actor: "Sabine Müller", type: "verified" }],
      };
      break;
    case "blocked":
      doc = {
        ...base,
        expiryDate: day(-15),
        daysUntilExpiry: -15,
        history: [
          ...base.history,
          { date: day(-75), event: "60-day expiry warning triggered", actor: "System", type: "warning" },
          { date: day(-15), event: "Document expired — supplier blocked from work orders", actor: "System", type: "blocked" },
        ],
      };
      ticket.title = "Public Liability Insurance — expired 15 days ago";
      ticket.criticality = "critical";
      ticket.primaryAction = "Review";
      ticket.ageLabel = "15 days ago";
      break;
  }
  return { ...EMPTY, ticket, docs: [doc], suppliers: [STEINBACH] };
}

/* ── Data governance ──────────────────────────────────────────────────── */

const WOLFF = supplier("s-wolff", "Wolff Gerüstbau GmbH", "supplier", { trade: "Scaffolding" });

function dataChangeFixture(
  state: (typeof FIXTURE_STATES)["Data Governance"][number],
  endorsedByMe: boolean,
  currentUserId: string
): TicketFixture {
  const standard = state === "Awaiting Review — standard risk";
  const status: DataGovernanceRequest["status"] = standard ? "Awaiting Review" : state;
  const endorsed = status !== "Awaiting Review";
  if (standard) {
    const request: DataGovernanceRequest = {
      id: "dgr-standard",
      supplierName: WOLFF.name,
      category: "Company Data",
      risk: "Standard",
      requestedBy: "Peter Wolff",
      requestedAt: day(-2),
      reason: "We moved our head office to a new address in Nuremberg.",
      fields: [{ label: "Address", before: "Hafenstraße 4, 90429 Nürnberg", after: "Südring 18, 90461 Nürnberg" }],
      status,
      approvalStep: 1,
    };
    const ticket: Ticket = {
      id: "t-dgr-standard",
      title: "Address change request — awaiting first-eye endorsement",
      criticality: "medium",
      entityName: WOLFF.name,
      entityType: "Supplier",
      ageLabel: "2 days ago",
      primaryAction: "Approve",
      source: "data-governance",
      category: "Data governance",
      targetId: request.id,
    };
    return { ...EMPTY, ticket, dataGovernanceRequests: [request], suppliers: [WOLFF] };
  }
  const request: DataGovernanceRequest = {
    id: `dgr-${status}`,
    supplierName: WOLFF.name,
    category: "Payment Data",
    risk: "Critical",
    requestedBy: "Peter Wolff",
    requestedAt: day(-3),
    reason: "Switching business banking provider for lower transfer fees on cross-border supplier payments.",
    fields: [
      { label: "IBAN", before: "•••• •••• •••• •••• 442 10", after: "DE27 1001 0010 0987 6543 21", sensitive: true },
      { label: "Bank Name", before: "Sparkasse Nürnberg", after: "Postbank" },
      { label: "BIC / SWIFT", before: "SSKNDE77XXX", after: "PBNKDEFFXXX" },
    ],
    status,
    approvalStep: endorsed ? 2 : 1,
    ...(endorsed
      ? { endorsedBy: endorsedByMe ? currentUserId : "u-jonas-becker", endorsedAt: day(-1) }
      : {}),
    ...(status === "Rejected"
      ? { rejectionReason: "The new account holder does not match the company name on the register." }
      : {}),
  };
  const ticket: Ticket = {
    id: `t-dgr-${status}`,
    title: endorsed
      ? "IBAN change request — awaiting second-eye approval"
      : "IBAN change request — awaiting first-eye endorsement",
    criticality: "high",
    entityName: WOLFF.name,
    entityType: "Supplier",
    ageLabel: "3 days ago",
    primaryAction: "Approve",
    source: "data-governance",
    category: "Data governance",
    targetId: request.id,
  };
  return { ...EMPTY, ticket, dataGovernanceRequests: [request], suppliers: [WOLFF] };
}

/* ── Onboarding ───────────────────────────────────────────────────────── */

const BAUER = supplier("s-bauer", "Bauer Sanitär GmbH", "prospect", {
  contacts: [{ name: "Klaus Bauer", role: "Owner", email: "klaus@bauer-sanitaer.de", phone: "+49 89 123456", primary: true }],
  vatId: "DE123456789",
  address: "Lindwurmstraße 12, 80337 München",
});

function onboardingDoc(name: string, category: string, status: DocStatus): SupplierDoc {
  return {
    id: `onb-doc-${name}`,
    supplierId: BAUER.id,
    supplierName: BAUER.name,
    trade: BAUER.trade,
    documentName: name,
    documentCategory: category,
    expiryDate: "",
    daysUntilExpiry: 0,
    status,
    history: [{ date: day(-6), event: "Uploaded during onboarding", actor: "Klaus Bauer", type: "upload" }],
  };
}

/** All five standard documents in, none rejected. */
const COMPLETE_DOCS = STANDARD_DOCUMENT_TYPES.map((d, i) =>
  onboardingDoc(d.name, d.category, i === 2 ? "pending-review" : "valid")
);

/** Two of five missing, one rejected: "2 missing, 1 rejected". */
const INCOMPLETE_DOCS = [
  onboardingDoc("Certificate of Incorporation", "Legal", "valid"),
  onboardingDoc("VAT Registration Certificate", "Tax", "pending-review"),
  onboardingDoc("Public Liability Insurance", "Insurance", "rejected-resubmit"),
];

type OnboardingFixtureState = Extract<FixtureState, (typeof FIXTURE_STATES)["Onboarding"][number]>;

function onboardingFixture(state: OnboardingFixtureState): TicketFixture {
  const status: OnboardingStatus = state.startsWith("In Review") ? "In Review" : (state as OnboardingStatus);
  // Draft (invitation revoked) has no application either.
  const invite = status === "Pending" || status === "Opened" || status === "Stale" || status === "Draft";
  const silence = { Pending: 4, Opened: 9, Stale: 31, Draft: 12 }[status as "Pending" | "Opened" | "Stale" | "Draft"] ?? 0;
  const caseItem: OnboardingCase = {
    id: `onb-${BAUER.id}`,
    companyName: BAUER.name,
    contactName: "Klaus Bauer",
    email: "klaus@bauer-sanitaer.de",
    // A revoked invitation has no live magic link.
    inviteToken: status === "Draft" ? undefined : "story-invite-token",
    status,
    criticality: status === "Stale" ? "high" : "medium",
    daysNoResponse: silence,
    invitedAt: day(invite ? -silence : -24),
    lastReminderAt: status === "Pending" ? undefined : day(status === "Opened" ? -2 : status === "Stale" ? -17 : -15),
    reviewNote:
      status === "Changes Requested"
        ? "Please upload page 2 of the liability policy with the insurer's signature."
        : status === "Rejected"
          ? "Your service area is outside the regions we currently contract in."
          : undefined,
  };

  const TITLES: Record<OnboardingFixtureState, string> = {
    Pending: "Invitation sent — 4 days without response",
    Opened: "Invitation sent — 9 days without response",
    Stale: "Invitation stale — 31 days without response",
    "In Review — all documents valid": "Application ready for review",
    "In Review — missing or rejected documents": "Application ready for review",
    "Changes Requested": "Changes requested — awaiting resubmission",
    "Contract Sent (Pending Signature)": "Contract sent — awaiting signature",
    Accepted: "Application accepted",
    Rejected: "Application rejected",
    Draft: "Invitation sent — 12 days without response",
  };
  const ticket: Ticket = {
    id: `t-onb-${state}`,
    title: TITLES[state],
    criticality: caseItem.criticality,
    entityName: BAUER.name,
    entityType: status === "Accepted" ? "Supplier" : "Prospect",
    ageLabel: invite ? `${silence} days ago` : "2 days ago",
    primaryAction: invite ? "Remind" : "Review",
    source: "onboarding",
    category: "Onboarding",
    targetId: caseItem.id,
  };

  // Before the prospect applies there is no profile and nothing uploaded.
  const docs = invite
    ? []
    : state === "In Review — missing or rejected documents"
      ? INCOMPLETE_DOCS
      : COMPLETE_DOCS;
  const profile = status === "Accepted" ? { ...BAUER, stage: "supplier" as const } : BAUER;
  return { ...EMPTY, ticket, onboardingCases: [caseItem], suppliers: invite ? [] : [profile], docs };
}

/* ── Contracts ────────────────────────────────────────────────────────── */

const THIEL = supplier("s-thiel", "Thiel Metallbau GmbH", "supplier", { trade: "Metalwork" });

function contractFixture(state: (typeof FIXTURE_STATES)["Contracts"][number]): TicketFixture {
  const status: Contract["status"] = state === "Expiring Soon — decision overdue" ? "Expiring Soon" : state;
  // timeLeftLabel is the stored clock; endDate / renewalBy sit on the same scale.
  const shape = {
    "Renewal Urgent": { left: 8, gap: 30, title: "Framework Contract FWK-2025-0099 — 8 days to expiry", crit: "critical" },
    "Expiring Soon": { left: 74, gap: 30, title: "Framework Contract FWK-2025-0099 — 74 days to expiry", crit: "high" },
    // The status lags the deadline: still "Expiring Soon" after the decision date passed.
    "Expiring Soon — decision overdue": {
      left: 20,
      gap: 30,
      title: "Framework Contract FWK-2025-0099 — 20 days to expiry",
      crit: "high",
    },
    "Renewal in Progress": { left: 40, gap: 30, title: "Framework Contract FWK-2025-0099 — renewal in progress", crit: "low" },
    "Opted Out": { left: 20, gap: 30, title: "Framework Contract FWK-2025-0099 — 20 days to expiry", crit: "low" },
    Active: { left: 196, gap: 90, title: "Framework Contract FWK-2025-0099 — 196 days to expiry", crit: "low" },
  }[state];
  const contract: Contract = {
    id: `c-${state}`,
    supplierName: THIEL.name,
    ref: "FWK-2025-0099",
    type: "Framework",
    annualValue: 410000,
    endDate: day(shape.left),
    renewalBy: day(shape.left - shape.gap),
    noticePeriod: "30d",
    timeLeftLabel: `${shape.left}d left`,
    status,
    renewalSentAt: status === "Renewal in Progress" ? day(-5) : undefined,
  };
  const ticket: Ticket = {
    id: `t-contract-${state}`,
    title: shape.title,
    criticality: shape.crit as Ticket["criticality"],
    entityName: THIEL.name,
    entityType: "Supplier",
    ageLabel: "2 days ago",
    primaryAction: status === "Renewal Urgent" ? "Renew" : "Review",
    source: "contracts",
    category: "Contracts",
    targetId: contract.id,
  };
  return { ...EMPTY, ticket, contracts: [contract], suppliers: [THIEL] };
}

/* ── No record ────────────────────────────────────────────────────────── */

const RIEDEL = supplier("s-riedel", "Riedel Fertigungen GmbH", "supplier", { trade: "Manufacturing" });

function noRecordFixture(state: "Linked record not found" | "Profile task"): TicketFixture {
  if (state === "Profile task") {
    return {
      ...EMPTY,
      suppliers: [RIEDEL],
      ticket: {
        id: "t-profile",
        title: "Profile completeness 61% — below 65% threshold",
        criticality: "high",
        entityName: RIEDEL.name,
        entityType: "Supplier",
        ageLabel: "5 days ago",
        primaryAction: "Request",
        source: "data-quality",
        category: "Onboarding",
      },
    };
  }
  return {
    ...EMPTY,
    suppliers: [RIEDEL],
    ticket: {
      id: "t-not-found",
      title: "Conflict Minerals Declaration — rejected, resubmission pending",
      criticality: "critical",
      entityName: RIEDEL.name,
      entityType: "Supplier",
      ageLabel: "12 days ago",
      primaryAction: "Escalate",
      source: "compliance-monitoring",
      category: "Document compliance",
      // Points at a document that is not in the data.
      targetId: "doc-deleted",
    },
  };
}

/* ── Entry point ──────────────────────────────────────────────────────── */

/** True when `state` is one of `type`'s states. */
export function isStateOf(type: FixtureType, state: FixtureState): boolean {
  return (FIXTURE_STATES[type] as readonly string[]).includes(state);
}

export function buildFixture({ type, state, endorsedByMe = false, recordMissing = false, currentUserId }: FixtureOptions): TicketFixture {
  // A state from another type (the Playground's two selects disagree) falls back to the type's first state.
  const s = isStateOf(type, state) ? state : FIXTURE_STATES[type][0];
  let fixture: TicketFixture;
  switch (type) {
    case "Compliance":
      fixture = complianceFixture(s as DocStatus);
      break;
    case "Data Governance":
      fixture = dataChangeFixture(s as (typeof FIXTURE_STATES)["Data Governance"][number], endorsedByMe, currentUserId);
      break;
    case "Onboarding":
      fixture = onboardingFixture(s as OnboardingFixtureState);
      break;
    case "Contracts":
      fixture = contractFixture(s as (typeof FIXTURE_STATES)["Contracts"][number]);
      break;
    default:
      fixture = noRecordFixture(s as "Linked record not found" | "Profile task");
  }
  if (!recordMissing) return fixture;
  // The ticket keeps its link, but the record it points at is gone.
  return {
    ...fixture,
    docs: [],
    contracts: [],
    dataGovernanceRequests: [],
    onboardingCases: [],
    ticket: { ...fixture.ticket, targetId: fixture.ticket.targetId ?? "missing" },
  };
}
