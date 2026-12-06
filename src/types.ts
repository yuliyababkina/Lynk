import type { WoSystem } from "@/lib/wo-systems";

export type Criticality = "critical" | "high" | "medium" | "low";

/** Workflow status of a Task Queue ticket. */
export type TicketStatus = "To do" | "In progress" | "Resolved";

export type TicketSource =
  | "compliance-monitoring"
  | "contracts"
  | "data-governance"
  | "onboarding"
  | "prospect"
  | "data-quality";

export type TicketCategory =
  | "Document compliance"
  | "Data governance"
  | "Contracts"
  | "Service agreements"
  | "Onboarding";

export interface Ticket {
  id: string;
  title: string;
  criticality: Criticality;
  entityName: string;
  entityType: "Supplier" | "Prospect" | "Service Provider";
  ageLabel: string;
  primaryAction: string;
  source: TicketSource;
  category: TicketCategory;
  targetId?: string;
  /** Workflow status. Defaults to "To do" when the DB row predates the column. */
  status?: TicketStatus;
  /** Legacy flag kept in sync with status === "Resolved" for backward compatibility. */
  resolved?: boolean;
  /** The one person who owns the task, or null when nobody does. Never a team. */
  assigneeId?: string | null;
  /** The principal whose task this is; Urban Habitat when not set. */
  principalId?: string;
}

/**
 * A person on the Principal's procurement staff — someone a task can be
 * assigned to. `team` is an attribute of the person: it only groups people in
 * the assignee picker and backs the "My team" filter. Tasks are never assigned
 * to a team.
 */
export interface User {
  id: string;
  name: string;
  email: string;
  team: string;
  /** Shown in the avatar, on the person's own colour (src/lib/avatar.ts). */
  avatarInitials: string;
  /** Optional photo. Replaces the initials when set; initials show if it fails to load. */
  avatarUrl?: string | null;
  /** The principal (tenant) this person works for; Urban Habitat when not set. */
  principalId?: string;
}

export type SupplierStage = "prospect" | "supplier" | "inactive";

export interface Contact {
  name: string;
  role: string;
  email: string;
  phone: string;
  primary?: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  stage: SupplierStage;
  /** Which work order system the company receives work orders through. An
   * attribute, not a lifecycle stage. "Unknown" until we learn otherwise. */
  woSystem: WoSystem;
  relationshipId: string;
  trade: string;
  region: string;
  compliance: "Fully Compliant" | "Pending Review" | "Blocked" | "Action Required" | "—";
  rating: number | null;
  openTickets: number;
  contacts: Contact[];
  regionsServed: string[];
  capabilities: string[];
  vatId?: string;
  iban?: string;
  address?: string;
  lastActive: string;
  /** When this supplier accepted the Terms & Conditions. Unset = not accepted,
   * and nothing may be saved for them until it is. Lives here rather than on
   * the onboarding case because acceptance outlives onboarding, and established
   * suppliers have no case at all. */
  termsAcceptedAt?: string;
  /** Which version was accepted (the terms change over time). */
  termsVersion?: string;
  /** Who accepted, for the audit trail. */
  termsAcceptedBy?: string;
}

export type DocStatus =
  | "valid"
  | "warning-60"
  | "warning-30"
  | "pending-review"
  | "rejected-resubmit"
  | "blocked"
  /** Rejected for good: the supplier cannot resubmit this file. */
  | "rejected"
  /** A missing document was requested from the supplier. */
  | "upload-requested";

export type ComplianceEventType =
  | "verified"
  | "warning"
  | "reminder"
  | "notification"
  | "blocked"
  | "upload"
  | "approved"
  | "first-approval"
  | "update-requested"
  | "rejected"
  | "upload-requested";

export interface ComplianceEvent {
  date: string;
  event: string;
  actor: string;
  type?: ComplianceEventType;
  /** Reason picked in the review decision (request update, reject). */
  reason?: string;
  /** Free text that went with the decision. */
  comment?: string;
}

export interface RenewalUpload {
  fileName: string;
  fileSize: string;
  uploadedAt: string;
  uploadedBy: string;
  /** Expiry of the uploaded file (display date), as the supplier confirmed it. */
  validUntil?: string;
  /** The uploaded file itself; it becomes the current file once accepted. */
  filePath?: string;
  fileUrl?: string;
}

export interface SupplierDoc {
  id: string;
  supplierId: string;
  supplierName: string;
  trade: string;
  documentName: string;
  documentCategory: string;
  expiryDate: string;
  daysUntilExpiry: number;
  status: DocStatus;
  /** Date the 30-day auto-notification was sent to the supplier portal. */
  autoNotified?: string;
  /** Contextual note explaining the current status (shown in the drawer callout). */
  statusNote?: string;
  /** A renewal file the supplier uploaded that is awaiting the manager's review. */
  renewal?: RenewalUpload;
  history: ComplianceEvent[];
  /** Storage object path + public URL for the CURRENT valid file, if one has been attached. */
  filePath?: string;
  fileUrl?: string;
  /** Kind of document — Certificate / Licence / Insurance Policy / … */
  documentType?: string;
  /** Authority or company that issued it (TÜV, Chamber of Commerce, insurer…). */
  issuingInstitution?: string;
  /** True for documents with no expiry (e.g. VAT registration). */
  doesNotExpire?: boolean;
  /** True once the uploader reviewed the pre-filled metadata instead of accepting it blindly. */
  metadataConfirmed?: boolean;
  /** Who uploaded the current file, and when (ISO). */
  uploadedBy?: string;
  uploadedAt?: string;
  /** Result of the automatic or manual check, shown in the review details. */
  checkResult?: string;
  /** Four-eyes: two different people must approve. */
  requiresFourEyes?: boolean;
  /** User id of the first approver, while the second approval is pending. */
  firstApprovedBy?: string;
  firstApprovedAt?: string;
  /** The data change request this document backs (e.g. a new bank account). */
  dataChangeId?: string;
  /** The principal whose requirement this document meets; Urban Habitat when not set. */
  principalId?: string;
}

export type ContractStatus = "Active" | "Expiring Soon" | "Renewal Urgent" | "Renewal in Progress" | "Opted Out";

export interface Contract {
  id: string;
  supplierName: string;
  ref: string;
  type: "Framework" | "Master Supply" | "Service Agreement";
  annualValue: number;
  endDate: string;
  renewalBy: string;
  noticePeriod: string;
  timeLeftLabel: string;
  status: ContractStatus;
  /** When the renewal contract went out for signature (display date). */
  renewalSentAt?: string;
  /** What the contract covers, e.g. "Scaffolding and site safety Bavaria". */
  title?: string;
  /** First day of validity (display date, like endDate). */
  startDate?: string;
  /** The signed PDF's file name. */
  fileName?: string;
  /** The principal this contract is with; Urban Habitat when not set. */
  principalId?: string;
}

export interface DataGovernanceRequest {
  id: string;
  supplierName: string;
  category: string;
  risk: "Critical" | "Standard";
  requestedBy: string;
  requestedAt: string;
  reason: string;
  fields: { label: string; before: string; after: string; sensitive?: boolean }[];
  status: "Awaiting Review" | "Endorsed — Awaiting 2nd Approval" | "Approved" | "Rejected";
  approvalStep: 1 | 2;
  /** User id of whoever gave the first review. They can't also give final approval. */
  endorsedBy?: string;
  endorsedAt?: string;
  /** Why the change was rejected; shown wherever the rejected request is. */
  rejectionReason?: string;
}

export type OnboardingStatus =
  /** Invitation revoked or not yet sent — no live magic link. */
  | "Draft"
  | "Stale"
  | "Pending"
  | "Opened"
  | "In Review"
  | "Changes Requested"
  /** Contract + catalogues sent to the supplier; waiting on their signature. */
  | "Contract Sent (Pending Signature)"
  | "Accepted"
  | "Rejected";

export interface OnboardingCase {
  id: string;
  companyName: string;
  contactName: string;
  status: OnboardingStatus;
  daysNoResponse: number;
  criticality: Criticality;
  /** PM feedback attached on a "Changes Requested" or "Rejected" decision.
   * Shown to the prospect so they know what to fix. */
  reviewNote?: string;
  /** Prospect's contact email — where the invitation / magic link was sent. */
  email?: string;
  /** Unique token embedded in the invite's magic link (?invite=<inviteToken>)
   * so a click can be resolved back to this case without a login. */
  inviteToken?: string;
  /** When the invitation was sent, and the last reminder after it (display dates). */
  invitedAt?: string;
  lastReminderAt?: string;
}

/**
 * How a company typed into the invite flow relates to the platform:
 *  - "new"        → not on Lynk; gets an email onboarding invitation
 *  - "on-lynk"    → has a verified profile elsewhere; gets a connection request
 *  - "connected"  → already active in your network; nothing to do
 */
export type InviteMatch = "new" | "on-lynk" | "connected";

export interface DirectoryCompany {
  name: string;
  trade: string;
  city: string;
  rating?: number;
  state: InviteMatch;
}

export type CatalogueStatus = "Active" | "Draft" | "Upcoming";
export type ResponseModel = "actively-agree" | "actively-disagree";
export type CatalogueLineChange = "added" | "changed" | "removed" | "unchanged";

export interface CatalogueLine {
  id: string;
  service: string;
  category: string;
  unit: string;
  rate: number;
}

export interface CatalogueLineDiff extends CatalogueLine {
  change: CatalogueLineChange;
  previousRate?: number;
}

export interface CatalogueVersionEntry {
  version: string;
  publishedAt: string;
  note: string;
}

export interface CatalogueSupplier {
  id: string;
  name: string;
  region: string;
  confirmed: boolean;
}

export interface Catalogue {
  id: string;
  name: string;
  trade: string;
  region: string;
  status: CatalogueStatus;
  versionLabel: string;
  currentVersion: string;
  awaitingFirstResponse: boolean;
  validFrom: string;
  validTo: string;
  responseModel: ResponseModel;
  services: CatalogueLine[];
  versions: CatalogueVersionEntry[];
  suppliers: CatalogueSupplier[];
}

/* Portal types */
export interface Principal {
  id: string;
  name: string;
  associatesCount?: number;
}

/* Supplier associates (ONE: Account → Associates) -------------------------- */

/** A person at one associate. Stored as jsonb on `supplier_associates.contacts`. */
export interface AssociateContact {
  name: string;
  function: string | null;
  area: string | null;
  phone: string | null;
  extension: string | null;
  mobile: string | null;
  email: string | null;
  primary: boolean;
}

export type BankApprovalStatus = "Approved" | "Pending" | "Rejected";

/** Stored as jsonb on `supplier_associates.bank_accounts`; dates are ISO (yyyy-mm-dd). */
export interface BankAccount {
  purpose: string;
  holder: string;
  iban: string;
  bic: string | null;
  bankName: string | null;
  validFrom: string | null;
  validUntil: string | null;
  /** Four-eyes state of this account. */
  approvalStatus: BankApprovalStatus;
  /** Approvals given so far / needed (four eyes = 2). Null when not tracked. */
  approvals: number | null;
  approvalsRequired: number | null;
}

/** One service an associate offers on one principal's marketplace (jsonb on supplier_associates.services). */
export interface AssociateService {
  /** The principal whose marketplace this is — a principal only sees its own. */
  marketplace: string;
  category: string | null;
  service: string;
  pricingType: string | null;
  price: number | null;
  unit: string | null;
  available: boolean;
}

/** One servicing region of an associate (jsonb on supplier_associates.regions). */
export interface ServiceRegion {
  country: string;
  state: string | null;
  district: string | null;
  zipCodes: string | null;
}

/**
 * The head office (`isHq`, exactly one per supplier) or a branch. `suppliers`
 * is the Account level; the company data lives here. A null on a branch means
 * "inherited from the HQ" — never "empty".
 */
export interface SupplierAssociate {
  id: string;
  supplierId: string;
  isHq: boolean;
  branchName: string | null;
  legalName: string | null;
  legalForm: string | null;
  industry: string | null;
  vatId: string | null;
  taxNumber: string | null;
  registerNo: string | null;
  registerCourt: string | null;
  website: string | null;
  street: string | null;
  postcode: string | null;
  city: string | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  correspondenceLanguage: string | null;
  onboardingStatus: string | null;
  /** null on a branch = inherited from the HQ. */
  contacts: AssociateContact[] | null;
  /** null on a branch = inherited from the HQ. */
  bankAccounts: BankAccount[] | null;
  /** Services per marketplace. Null = none recorded. */
  services: AssociateService[] | null;
  /** Servicing regions. Null = none recorded. */
  regions: ServiceRegion[] | null;
}

/* Supplier relations (principal × supplier) -------------------------------- */

export type RelationStage = "prospect" | "supplier";
export type RelationStatus = "Approved" | "Blocked" | "Inactive";
export type RelationRole = "Creditor" | "Debtor" | "Creditor & debtor";

/**
 * The part of a relation the supplier may see — and the only shape supplier
 * portal code is given. `id` is relationshipId(principalId, supplierId).
 */
export interface PortalSupplierRelation {
  id: string;
  principalId: string;
  supplierId: string;
  stage: RelationStage;
  status: RelationStatus;
  /** ISO date (yyyy-mm-dd) an inactive period ends; after it the relation counts as active. */
  statusUntil: string | null;
  /** Open items from this principal (portal Principals page). */
  pendingCount: number;
  /** Changes this principal asked for (portal Principals page). */
  changesRequestedCount: number;
  /** SHARED with the supplier: the category of a block or inactive period, e.g. "Quality issues". */
  statusReasonCategory: string | null;
  /** SHARED: the system set this block (missing document); it lifts itself. */
  statusAutomatic: boolean;
  /** SHARED: group companies that blocked this supplier, name and reason category only. */
  blockedCompanies: { name: string; reasonCategory: string }[];
}

/**
 * The reason given for a status change: a category the supplier sees, and a
 * comment that stays with the principal.
 */
export interface StatusReason {
  category: string;
  comment: string;
}

/** One ERP company of the principal's group. Principal-internal. */
export interface GroupCompany {
  name: string;
  erpSystem: string | null;
  role: RelationRole | null;
  creditorNo: string | null;
  debtorNo: string | null;
  status: string;
  /** INTERNAL reason text. */
  statusReason: string | null;
  /** SHARED category of a block for this company. */
  statusReasonCategory: string | null;
  since: string | null;
}

/**
 * The whole relation, principal-internal fields included. Owned by the
 * principal; never loaded in the supplier portal (LYNK-114 adds the query).
 */
export interface SupplierRelation extends PortalSupplierRelation {
  /** Principal-side reason line: category and internal comment together. */
  statusReason: string | null;
  /** INTERNAL comment that went with the status change. Never shown to the supplier. */
  statusComment: string | null;
  /** Who last changed the status — a person's name, or "System" for an automatic change. */
  statusChangedBy: string | null;
  /** ISO timestamp of the last status change. */
  statusChangedAt: string | null;
  role: RelationRole | null;
  businessPartnerNo: string | null;
  ownerUserId: string | null;
  segmentation: string | null;
  premium: boolean;
  internalNote: string | null;
  groupCompanies: GroupCompany[];
  /** Classification. */
  idNo2: string | null;
  teamCode: string | null;
  /** Accounting: ERP sync, null when never set up. */
  erpSyncStatus: ErpSyncStatus | null;
  /** ISO timestamp of the last successful sync. */
  erpSyncedAt: string | null;
  sepaMandates: SepaMandate[];
  /** Fields the principal defines and maintains. Supplier-maintained fields are shared data, not here. */
  additionalFields: AdditionalField[];
}

export type ErpSyncStatus = "synced" | "error" | "not-connected";

export interface SepaMandate {
  company: string;
  reference: string;
  /** ISO date. */
  since: string | null;
  status: string;
}

export interface AdditionalField {
  label: string;
  value: string;
  /** Who maintains it on the principal side, e.g. "Principal (compliance team)". */
  maintainedBy: string | null;
}

/* Supplier notes ------------------------------------------------------------ */

/**
 * An internal note on one relation (`supplier_notes`). Principal-internal: the
 * supplier portal never selects it.
 */
/** A file on an internal note, e.g. an audit report. */
export interface NoteAttachment {
  name: string;
  fileUrl: string;
}

export interface SupplierNote {
  id: string;
  relationId: string;
  /** Set when the author is one of our users; null for other principals' people. */
  authorUserId: string | null;
  /** As written at insert time. */
  authorName: string;
  body: string;
  pinned: boolean;
  attachments: NoteAttachment[];
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string;
}

/* Supplier activity --------------------------------------------------------- */

/** Status token set; the timeline dot colour is read from it, never from the text. */
export type ActivityTone = "critical" | "warning" | "success" | "medium" | "low";
/** What an activity entry is about — the Activity tab filters on it. */
export type ActivityKind = "status" | "document" | "data" | "system";

/** One `activity_log` row that belongs to a supplier's history. */
export interface ActivityEntry {
  id: string;
  supplierId: string;
  /** ISO timestamp. */
  occurredAt: string;
  actor: string;
  action: string;
  detail: string | null;
  tone: ActivityTone;
  /** Whose relation history this belongs to; null for entries from before LYNK-114. */
  principalId: string | null;
  kind: ActivityKind | null;
}

/* Chat ------------------------------------------------------------------- */

/** Which end of a relationship acted. `system` is the app itself, narrating a
 * lifecycle event (invited / changes requested / accepted / rejected / new
 * application) into the conversation. */
export type ChatSide = "principal" | "supplier";
export type ChatAuthorSide = ChatSide | "system";

/** What a message points at. Chat holds no files — a document message links to
 * the normal upload flow instead of carrying an attachment. */
export type ChatContextType = "document" | "data-change" | "onboarding-case";

export interface ChatContext {
  type: ChatContextType;
  id: string;
  /** Stored on the message so the chip still reads correctly if the target goes. */
  label: string;
}

export interface ChatMessage {
  id: string;
  relationshipId: string;
  authorSide: ChatAuthorSide;
  /** Denormalised at insert time: a message records who said it *then*. */
  authorName: string;
  authorCompany: string;
  authorRole?: string;
  body: string;
  context?: ChatContext;
  createdAt: string;
  /** True once the author is no longer active — rendered as "(inactive)". */
  authorInactive?: boolean;
}

/** Per-side read marker. Unread = the other side's messages after `lastReadAt`. */
export interface ChatRead {
  relationshipId: string;
  side: ChatSide;
  lastReadAt: string;
  notifiedAt?: string;
}
