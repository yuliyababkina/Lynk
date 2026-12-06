import { supabase, isSupabaseConfigured } from "./supabase";
import { toWoSystem } from "./wo-systems";
import { relationshipId } from "./relationship";
import { URBAN_HABITAT_ID } from "./principal";
import * as staticData from "../data";
import type {
  Supplier,
  Ticket,
  SupplierDoc,
  Contract,
  DataGovernanceRequest,
  OnboardingCase,
  Catalogue,
  CatalogueSupplier,
  DocStatus,
  RenewalUpload,
  TicketStatus,
  ComplianceEvent,
  ChatMessage,
  ChatRead,
  ChatSide,
  User,
  SupplierAssociate,
  AssociateContact,
  BankAccount,
  PortalSupplierRelation,
  ActivityEntry,
  ActivityTone,
  ActivityKind,
  Contact,
  BankApprovalStatus,
  AssociateService,
  ServiceRegion,
  SupplierRelation,
  GroupCompany,
  SupplierNote,
  NoteAttachment,
  ErpSyncStatus,
} from "../types";

export interface LynkDataset {
  /** Head offices and branches of every supplier (`supplier_associates`). */
  associates: SupplierAssociate[];
  /**
   * Principal × supplier relations, supplier-visible columns only. Loaded once
   * for every role, so no principal-internal field may ever be selected here.
   */
  relations: PortalSupplierRelation[];
  /** `activity_log` rows that belong to one supplier's history, newest first. */
  supplierActivity: ActivityEntry[];
  suppliers: Supplier[];
  tickets: Ticket[];
  docs: SupplierDoc[];
  contracts: Contract[];
  dataGovernanceRequests: DataGovernanceRequest[];
  onboardingCases: OnboardingCase[];
  catalogues: Catalogue[];
  chatMessages: ChatMessage[];
  chatReads: ChatRead[];
  /** Procurement staff a task can be assigned to. */
  users: User[];
}

/** A row with no principal predates the second tenant and belongs to Urban Habitat. */
export const belongsToTenant = (row: { principalId?: string }, tenantId: string) =>
  (row.principalId ?? URBAN_HABITAT_ID) === tenantId;

/**
 * The signed-in principal's slice: its tasks, documents, contracts and people.
 * Suppliers, associates and relations stay whole; relations carry their own
 * principal and the screens pick theirs by id.
 */
export function scopeToTenant(data: LynkDataset, tenantId: string = staticData.PRINCIPAL_ID): LynkDataset {
  return {
    ...data,
    tickets: data.tickets.filter((x) => belongsToTenant(x, tenantId)),
    docs: data.docs.filter((x) => belongsToTenant(x, tenantId)),
    contracts: data.contracts.filter((x) => belongsToTenant(x, tenantId)),
    users: data.users.filter((x) => belongsToTenant(x, tenantId)),
  };
}

function getStaticDataset(): LynkDataset {
  return scopeToTenant({
    suppliers: staticData.SUPPLIERS,
    tickets: staticData.TICKETS,
    docs: staticData.DOCS,
    contracts: staticData.CONTRACTS,
    dataGovernanceRequests: staticData.DATA_GOVERNANCE_REQUESTS,
    onboardingCases: staticData.ONBOARDING_CASES,
    catalogues: staticData.CATALOGUES,
    chatMessages: staticData.CHAT_MESSAGES,
    chatReads: [],
    users: staticData.USERS,
    associates: staticData.SUPPLIER_ASSOCIATES,
    relations: staticData.SUPPLIER_RELATIONS,
    supplierActivity: staticData.supplierActivitySeed(),
  });
}

/* ---------------------------------------------------------------------- */
/* Row → app-shape mappers (snake_case DB columns → camelCase TS types)   */
/* ---------------------------------------------------------------------- */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapSupplier(row: any): Supplier {
  return {
    id: row.id,
    name: row.name,
    stage: row.stage,
    woSystem: toWoSystem(row.wo_system),
    // The Urban Habitat relation — the tenant this app runs for.
    relationshipId: relationshipId(staticData.PRINCIPAL_ID, row.id),
    trade: row.trade,
    region: row.region,
    compliance: row.compliance,
    rating: row.rating,
    openTickets: row.open_tickets,
    contacts: row.contacts ?? [],
    regionsServed: row.regions_served ?? [],
    capabilities: row.capabilities ?? [],
    vatId: row.vat_id ?? undefined,
    iban: row.iban ?? undefined,
    address: row.address ?? undefined,
    lastActive: row.last_active ?? "",
    termsAcceptedAt: row.terms_accepted_at ?? undefined,
    termsVersion: row.terms_version ?? undefined,
    termsAcceptedBy: row.terms_accepted_by ?? undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapTicket(row: any): Ticket & { resolved?: boolean } {
  return {
    id: row.id,
    title: row.title,
    criticality: row.criticality,
    entityName: row.entity_name,
    entityType: row.entity_type,
    ageLabel: row.age_label ?? "",
    primaryAction: row.primary_action,
    source: row.source,
    category: row.category,
    targetId: row.target_id ?? undefined,
    // `status` column may not exist yet on older projects — derive from `resolved`.
    status: (row.status as Ticket["status"]) ?? (row.resolved ? "Resolved" : "To do"),
    resolved: row.resolved ?? false,
    // Until the assignee migration has run the column is absent (not null), so
    // fall back to the seeded mix rather than showing every task unassigned.
    assigneeId:
      "assignee_id" in row ? (row.assignee_id ?? null) : (staticData.SEED_TICKET_ASSIGNEES[row.id] ?? null),
    principalId: row.principal_id ?? undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapUser(row: any): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    team: row.team,
    avatarInitials: row.avatar_initials,
    avatarUrl: row.avatar_url ?? null,
    principalId: row.principal_id ?? undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDoc(row: any): SupplierDoc {
  return {
    id: row.id,
    supplierId: row.supplier_id,
    supplierName: row.supplier_name,
    trade: row.trade ?? "",
    documentName: row.document_name,
    documentCategory: row.document_category ?? "",
    expiryDate: row.expiry_date ?? "",
    daysUntilExpiry: row.days_until_expiry ?? 0,
    status: row.status as DocStatus,
    autoNotified: row.auto_notified ?? undefined,
    statusNote: row.status_note ?? undefined,
    renewal: row.renewal ?? undefined,
    history: row.history ?? [],
    filePath: row.file_path ?? undefined,
    fileUrl: row.file_url ?? undefined,
    documentType: row.document_type ?? undefined,
    issuingInstitution: row.issuing_institution ?? undefined,
    doesNotExpire: row.does_not_expire ?? false,
    metadataConfirmed: row.metadata_confirmed ?? false,
    uploadedBy: row.uploaded_by ?? undefined,
    uploadedAt: row.uploaded_at ?? undefined,
    checkResult: row.check_result ?? undefined,
    requiresFourEyes: row.requires_four_eyes ?? false,
    firstApprovedBy: row.first_approved_by ?? undefined,
    firstApprovedAt: row.first_approved_at ?? undefined,
    dataChangeId: row.data_change_id ?? undefined,
    principalId: row.principal_id ?? undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapContract(row: any): Contract {
  return {
    id: row.id,
    supplierName: row.supplier_name,
    ref: row.ref,
    type: row.type,
    annualValue: Number(row.annual_value),
    endDate: row.end_date,
    renewalBy: row.renewal_by,
    noticePeriod: row.notice_period,
    timeLeftLabel: row.time_left_label,
    status: row.status,
    renewalSentAt: row.renewal_sent_at ?? undefined,
    title: row.title ?? undefined,
    startDate: row.start_date ?? undefined,
    fileName: row.file_name ?? undefined,
    principalId: row.principal_id ?? undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDgr(row: any): DataGovernanceRequest {
  return {
    id: row.id,
    supplierName: row.supplier_name,
    category: row.category,
    risk: row.risk,
    requestedBy: row.requested_by,
    requestedAt: row.requested_at,
    reason: row.reason,
    fields: row.fields ?? [],
    status: row.status,
    approvalStep: row.approval_step,
    endorsedBy: row.endorsed_by ?? undefined,
    endorsedAt: row.endorsed_at ?? undefined,
    rejectionReason: row.rejection_reason ?? undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapOnboarding(row: any): OnboardingCase {
  return {
    id: row.id,
    companyName: row.company_name,
    contactName: row.contact_name ?? "",
    status: row.status,
    daysNoResponse: row.days_no_response ?? 0,
    criticality: row.criticality,
    email: row.email ?? undefined,
    inviteToken: row.invite_token ?? undefined,
    invitedAt: row.invited_at ?? undefined,
    lastReminderAt: row.last_reminder_at ?? undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapChatMessage(row: any): ChatMessage {
  return {
    id: row.id,
    relationshipId: row.relationship_id,
    authorSide: row.author_side,
    authorName: row.author_name,
    authorCompany: row.author_company,
    authorRole: row.author_role ?? undefined,
    body: row.body,
    context: row.context_type
      ? { type: row.context_type, id: row.context_id, label: row.context_label ?? row.context_id }
      : undefined,
    createdAt: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapChatRead(row: any): ChatRead {
  return {
    relationshipId: row.relationship_id,
    side: row.side,
    lastReadAt: row.last_read_at,
    notifiedAt: row.notified_at ?? undefined,
  };
}

function mapCatalogue(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  row: any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supplierRows: any[]
): Catalogue {
  const suppliers: CatalogueSupplier[] = supplierRows.map((s) => ({
    id: s.supplier_ref,
    name: s.name,
    region: s.region ?? "",
    confirmed: s.confirmed,
  }));
  return {
    id: row.id,
    name: row.name,
    trade: row.trade,
    region: row.region,
    status: row.status,
    versionLabel: row.version_label,
    currentVersion: row.current_version,
    awaitingFirstResponse: row.awaiting_first_response ?? false,
    validFrom: row.valid_from,
    validTo: row.valid_to,
    responseModel: row.response_model,
    services: row.services ?? [],
    versions: row.versions ?? [],
    suppliers,
  };
}

/* ---------------------------------------------------------------------- */
/* Associates, relations, activity (LYNK-122)                              */
/* Typed rows instead of `any`: these tables are new, so their mappers can */
/* say exactly which columns they read.                                    */
/* ---------------------------------------------------------------------- */

interface AssociateContactJson {
  name?: string | null;
  function?: string | null;
  area?: string | null;
  phone?: string | null;
  extension?: string | null;
  mobile?: string | null;
  email?: string | null;
  primary?: boolean | null;
}

interface BankAccountJson {
  purpose?: string | null;
  holder?: string | null;
  iban?: string | null;
  bic?: string | null;
  bank_name?: string | null;
  valid_from?: string | null;
  valid_until?: string | null;
  approval_status?: string | null;
  approvals?: number | null;
  approvals_required?: number | null;
}

interface AssociateServiceJson {
  marketplace?: string | null;
  category?: string | null;
  service?: string | null;
  pricing_type?: string | null;
  price?: number | null;
  unit?: string | null;
  available?: boolean | null;
}

interface ServiceRegionJson {
  country?: string | null;
  state?: string | null;
  district?: string | null;
  zip_codes?: string | null;
}

export interface SupplierAssociateRow {
  id: string;
  supplier_id: string;
  is_hq: boolean;
  branch_name: string | null;
  legal_name: string | null;
  legal_form: string | null;
  industry: string | null;
  vat_id: string | null;
  tax_number: string | null;
  register_no: string | null;
  register_court: string | null;
  website: string | null;
  street: string | null;
  postcode: string | null;
  city: string | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  correspondence_language: string | null;
  onboarding_status: string | null;
  contacts: AssociateContactJson[] | null;
  bank_accounts: BankAccountJson[] | null;
  services?: AssociateServiceJson[] | null;
  regions?: ServiceRegionJson[] | null;
}

/**
 * The only `supplier_relations` columns this app selects today. Deliberately an
 * allow-list: status_reason, owner_user_id, internal_note, group_companies and
 * business_partner_no are principal-internal, and this dataset is loaded for
 * the supplier portal too. LYNK-114 adds a separate, principal-only query.
 */
export const PORTAL_RELATION_COLUMNS =
  "id, principal_id, supplier_id, stage, status, status_until, pending_count, changes_requested_count, status_reason_category, status_automatic, blocked_companies";

/** The same allow-list before 2026-12-06_portal_status.sql (no view, no shared reason yet). */
const PORTAL_RELATION_COLUMNS_LEGACY =
  "id, principal_id, supplier_id, stage, status, status_until, pending_count, changes_requested_count";

/**
 * Supplier-visible relations from the portal-safe view. Before the view exists,
 * the table with the legacy allow-list: the portal then shows status without
 * reasons rather than failing.
 */
async function fetchPortalRelations() {
  const res = await supabase.from("portal_supplier_relations").select(PORTAL_RELATION_COLUMNS);
  if (!res.error) return res;
  console.warn("[Lynk] portal_supplier_relations unavailable, run 2026-12-06_portal_status.sql:", res.error.message);
  return supabase.from("supplier_relations").select(PORTAL_RELATION_COLUMNS_LEGACY);
}

export interface PortalSupplierRelationRow {
  id: string;
  principal_id: string;
  supplier_id: string;
  stage: PortalSupplierRelation["stage"];
  status: PortalSupplierRelation["status"];
  status_until?: string | null;
  pending_count: number | null;
  changes_requested_count: number | null;
  status_reason_category?: string | null;
  status_automatic?: boolean | null;
  blocked_companies?: { name?: string; reason_category?: string }[] | null;
}

export interface SupplierActivityRow {
  id: number | string;
  supplier_id: string;
  occurred_at: string;
  actor: string;
  action: string;
  detail: string | null;
  tone: string | null;
  principal_id?: string | null;
  kind?: ActivityKind | null;
}

const ACTIVITY_COLUMNS = "id, supplier_id, occurred_at, actor, action, detail, tone, principal_id, kind";

export function mapAssociateContact(c: AssociateContactJson): AssociateContact {
  return {
    name: c.name ?? "",
    function: c.function ?? null,
    area: c.area ?? null,
    phone: c.phone ?? null,
    extension: c.extension ?? null,
    mobile: c.mobile ?? null,
    email: c.email ?? null,
    primary: c.primary ?? false,
  };
}

export function mapBankAccount(b: BankAccountJson): BankAccount {
  return {
    purpose: b.purpose ?? "",
    holder: b.holder ?? "",
    iban: b.iban ?? "",
    bic: b.bic ?? null,
    bankName: b.bank_name ?? null,
    validFrom: b.valid_from ?? null,
    validUntil: b.valid_until ?? null,
    approvalStatus: toBankApprovalStatus(b.approval_status),
    approvals: b.approvals ?? null,
    approvalsRequired: b.approvals_required ?? null,
  };
}

/** Normalises the stored approval text; anything not approved or rejected is waiting. */
export function toBankApprovalStatus(value: string | null | undefined): BankApprovalStatus {
  const v = (value ?? "").toLowerCase();
  if (v.startsWith("approved")) return "Approved";
  if (v.startsWith("rejected")) return "Rejected";
  return "Pending";
}

export function mapAssociateService(s: AssociateServiceJson): AssociateService {
  return {
    marketplace: s.marketplace ?? "",
    category: s.category ?? null,
    service: s.service ?? "",
    pricingType: s.pricing_type ?? null,
    price: s.price ?? null,
    unit: s.unit ?? null,
    available: s.available ?? true,
  };
}

export function mapServiceRegion(r: ServiceRegionJson): ServiceRegion {
  return { country: r.country ?? "", state: r.state ?? null, district: r.district ?? null, zipCodes: r.zip_codes ?? null };
}

export function mapAssociate(row: SupplierAssociateRow): SupplierAssociate {
  return {
    id: row.id,
    supplierId: row.supplier_id,
    isHq: row.is_hq,
    branchName: row.branch_name,
    legalName: row.legal_name,
    legalForm: row.legal_form,
    industry: row.industry,
    vatId: row.vat_id,
    taxNumber: row.tax_number,
    registerNo: row.register_no,
    registerCourt: row.register_court,
    website: row.website,
    street: row.street,
    postcode: row.postcode,
    city: row.city,
    country: row.country,
    phone: row.phone,
    email: row.email,
    correspondenceLanguage: row.correspondence_language,
    onboardingStatus: row.onboarding_status,
    contacts: row.contacts ? row.contacts.map(mapAssociateContact) : null,
    bankAccounts: row.bank_accounts ? row.bank_accounts.map(mapBankAccount) : null,
    services: row.services ? row.services.map(mapAssociateService) : null,
    regions: row.regions ? row.regions.map(mapServiceRegion) : null,
  };
}

export function mapPortalRelation(row: PortalSupplierRelationRow): PortalSupplierRelation {
  return {
    id: row.id,
    principalId: row.principal_id,
    supplierId: row.supplier_id,
    stage: row.stage,
    status: row.status,
    statusUntil: row.status_until ?? null,
    pendingCount: row.pending_count ?? 0,
    changesRequestedCount: row.changes_requested_count ?? 0,
    statusReasonCategory: row.status_reason_category ?? null,
    statusAutomatic: row.status_automatic ?? false,
    blockedCompanies: (row.blocked_companies ?? []).map((b) => ({ name: b.name ?? "", reasonCategory: b.reason_category ?? "Other" })),
  };
}

const ACTIVITY_TONES: ActivityTone[] = ["critical", "warning", "success", "medium", "low"];

/** Reads a stored tone; the pre-LYNK-114 values (danger, neutral) map onto the token set. */
export function toActivityTone(tone: string | null | undefined): ActivityTone {
  if (tone === "danger") return "critical";
  if (tone && (ACTIVITY_TONES as string[]).includes(tone)) return tone as ActivityTone;
  return "low";
}

export function mapSupplierActivity(row: SupplierActivityRow): ActivityEntry {
  return {
    id: String(row.id),
    supplierId: row.supplier_id,
    occurredAt: row.occurred_at,
    actor: row.actor,
    action: row.action,
    detail: row.detail,
    tone: toActivityTone(row.tone),
    principalId: row.principal_id ?? null,
    kind: row.kind ?? null,
  };
}

/* ---------------------------------------------------------------------- */
/* Supplier relation — principal-only (LYNK-114)                           */
/* ---------------------------------------------------------------------- */

interface GroupCompanyJson {
  name?: string | null;
  erp_system?: string | null;
  role?: GroupCompany["role"];
  creditor_no?: string | null;
  debtor_no?: string | null;
  status?: string | null;
  status_reason?: string | null;
  status_reason_category?: string | null;
  since?: string | null;
}

export interface SupplierRelationRow extends PortalSupplierRelationRow {
  status_reason: string | null;
  status_comment?: string | null;
  status_changed_by?: string | null;
  status_changed_at?: string | null;
  role: SupplierRelation["role"];
  business_partner_no: string | null;
  owner_user_id: string | null;
  segmentation: string | null;
  premium: boolean | null;
  internal_note: string | null;
  group_companies: GroupCompanyJson[] | null;
  id_no_2?: string | null;
  team_code?: string | null;
  erp_sync_status?: ErpSyncStatus | null;
  erp_synced_at?: string | null;
  sepa_mandates?: { company?: string; reference?: string; since?: string | null; status?: string }[] | null;
  additional_fields?: { label?: string; value?: string; maintained_by?: string | null }[] | null;
}

export function mapGroupCompany(g: GroupCompanyJson): GroupCompany {
  return {
    name: g.name ?? "",
    erpSystem: g.erp_system ?? null,
    role: g.role ?? null,
    creditorNo: g.creditor_no ?? null,
    debtorNo: g.debtor_no ?? null,
    status: g.status ?? "Active",
    statusReason: g.status_reason ?? null,
    statusReasonCategory: g.status_reason_category ?? null,
    since: g.since ?? null,
  };
}

export function mapSupplierRelation(row: SupplierRelationRow): SupplierRelation {
  const groupCompanies = (row.group_companies ?? []).map(mapGroupCompany);
  return {
    ...mapPortalRelation(row),
    // The principal sees the whole reason; the portal view never carries it.
    // With a category: "Quality issues — <internal comment>"; older rows keep their text.
    statusReason: row.status_reason_category
      ? row.status_comment
        ? `${row.status_reason_category} — ${row.status_comment}`
        : row.status_reason_category
      : row.status_reason,
    statusComment: row.status_comment ?? null,
    blockedCompanies: groupCompanies
      .filter((g) => g.status === "Blocked")
      .map((g) => ({ name: g.name, reasonCategory: g.statusReasonCategory ?? "Other" })),
    statusChangedBy: row.status_changed_by ?? null,
    statusChangedAt: row.status_changed_at ?? null,
    role: row.role,
    businessPartnerNo: row.business_partner_no,
    ownerUserId: row.owner_user_id,
    segmentation: row.segmentation,
    premium: row.premium ?? false,
    internalNote: row.internal_note,
    groupCompanies,
    idNo2: row.id_no_2 ?? null,
    teamCode: row.team_code ?? null,
    erpSyncStatus: row.erp_sync_status ?? null,
    erpSyncedAt: row.erp_synced_at ?? null,
    sepaMandates: (row.sepa_mandates ?? []).map((m) => ({
      company: m.company ?? "",
      reference: m.reference ?? "",
      since: m.since ?? null,
      status: m.status ?? "",
    })),
    additionalFields: (row.additional_fields ?? []).map((f) => ({
      label: f.label ?? "",
      value: f.value ?? "",
      maintainedBy: f.maintained_by ?? null,
    })),
  };
}

/**
 * The whole relation, principal-internal fields included. Principal screens
 * only: it is fetched when a supplier profile opens, never in fetchAllData
 * (which the supplier portal shares). Null when there is no relation yet.
 */
export async function fetchSupplierRelationDb(
  principalId: string,
  supplierId: string
): Promise<SupplierRelation | null> {
  if (!isSupabaseConfigured) return staticData.supplierRelationSeed(principalId, supplierId);
  const { data, error } = await supabase
    .from("supplier_relations")
    .select("*")
    .eq("id", relationshipId(principalId, supplierId))
    .maybeSingle();
  if (error) {
    console.warn("[Lynk] fetchSupplierRelationDb failed, using static mirror:", error.message);
    return staticData.supplierRelationSeed(principalId, supplierId);
  }
  return data ? mapSupplierRelation(data as SupplierRelationRow) : null;
}

/* Notes ---------------------------------------------------------------------- */

const NOTE_COLUMNS = "id, relation_id, author_user_id, author_name, body, pinned, attachments, created_at, updated_at";

interface SupplierNoteRow {
  id: string;
  relation_id: string;
  author_user_id: string | null;
  author_name: string;
  body: string;
  pinned: boolean;
  attachments: { name?: string; file_url?: string }[] | null;
  created_at: string;
  updated_at: string;
}

export const mapSupplierNote = (row: SupplierNoteRow): SupplierNote => ({
  id: row.id,
  relationId: row.relation_id,
  authorUserId: row.author_user_id,
  authorName: row.author_name,
  body: row.body,
  pinned: row.pinned,
  attachments: (row.attachments ?? []).map((a) => ({ name: a.name ?? "", fileUrl: a.file_url ?? "" })),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

/** A relation's internal notes, deleted ones left out. Principal screens only. */
export async function fetchSupplierNotesDb(relationId: string): Promise<SupplierNote[]> {
  if (!isSupabaseConfigured) return staticData.supplierNotesSeed(relationId);
  const { data, error } = await supabase
    .from("supplier_notes")
    .select(NOTE_COLUMNS)
    .eq("relation_id", relationId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false });
  if (error) {
    console.warn("[Lynk] fetchSupplierNotesDb failed, using static mirror:", error.message);
    return staticData.supplierNotesSeed(relationId);
  }
  return (data as SupplierNoteRow[]).map(mapSupplierNote);
}

const noteAttachmentsJson = (attachments: NoteAttachment[]) =>
  attachments.map((a) => ({ name: a.name, file_url: a.fileUrl }));

/** Adds an internal note. Returns the note as stored (or as it would be, without Supabase). */
export async function insertSupplierNoteDb(
  note: Pick<SupplierNote, "relationId" | "authorUserId" | "authorName" | "body" | "pinned" | "attachments">
): Promise<SupplierNote> {
  const now = new Date().toISOString();
  const local: SupplierNote = { ...note, id: `local-note-${Date.now()}`, createdAt: now, updatedAt: now };
  if (!isSupabaseConfigured) return local;
  const { data, error } = await supabase
    .from("supplier_notes")
    .insert({
      relation_id: note.relationId,
      author_user_id: note.authorUserId,
      author_name: note.authorName,
      body: note.body,
      pinned: note.pinned,
      attachments: noteAttachmentsJson(note.attachments),
    })
    .select(NOTE_COLUMNS)
    .single();
  if (error) throw new Error(error.message);
  return mapSupplierNote(data as SupplierNoteRow);
}

/** Edits a note's text or pin. */
export async function updateSupplierNoteDb(id: string, patch: Partial<Pick<SupplierNote, "body" | "pinned">>) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("supplier_notes")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

/** Soft delete: the row stays for the audit trail, the timeline leaves it out. */
export async function deleteSupplierNoteDb(id: string) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from("supplier_notes").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
}

/** Uploads a file for a note. Internal: stored under notes/, never listed in the portal. */
export async function uploadNoteAttachmentDb(relationId: string, file: File): Promise<NoteAttachment> {
  if (!isSupabaseConfigured) return { name: file.name, fileUrl: URL.createObjectURL(file) };
  const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, "_");
  const path = `notes/${relationId.replace(/[^A-Za-z0-9_-]+/g, "_")}/${Date.now()}-${safe}`;
  const { error } = await supabase.storage.from(DOCUMENTS_BUCKET).upload(path, file, { contentType: file.type || undefined });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return { name: file.name, fileUrl: supabase.storage.from(DOCUMENTS_BUCKET).getPublicUrl(path).data.publicUrl };
}

/** A relation's group companies, written back whole (status per company). */
export async function setGroupCompaniesDb(relationId: string, groupCompanies: GroupCompany[]) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("supplier_relations")
    .update({
      group_companies: groupCompanies.map((g) => ({
        name: g.name,
        erp_system: g.erpSystem,
        role: g.role,
        creditor_no: g.creditorNo,
        debtor_no: g.debtorNo,
        status: g.status,
        status_reason: g.statusReason,
        status_reason_category: g.statusReasonCategory,
        since: g.since,
      })),
    })
    .eq("id", relationId);
  if (error) throw new Error(`Saving the group company status failed: ${error.message}`);
}

/** Block, unblock or set inactive: the relation's status, why, until when, by whom. */
export async function setRelationStatusDb(
  relationId: string,
  patch: Pick<
    SupplierRelation,
    "status" | "statusReason" | "statusReasonCategory" | "statusComment" | "statusUntil" | "statusChangedBy" | "statusChangedAt"
  >
) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("supplier_relations")
    .update({
      status: patch.status,
      status_reason: patch.statusReason,
      status_reason_category: patch.statusReasonCategory,
      status_comment: patch.statusComment,
      // A person changed it: whatever the system had set is no longer automatic.
      status_automatic: false,
      status_until: patch.statusUntil,
      status_changed_by: patch.statusChangedBy,
      status_changed_at: patch.statusChangedAt,
    })
    .eq("id", relationId);
  if (error) throw new Error(`Saving the supplier status failed: ${error.message}`);
}

/** Classification: segmentation, premium, ID no. 2, team code. Principal-internal. */
export async function setRelationClassificationDb(
  relationId: string,
  patch: Pick<SupplierRelation, "segmentation" | "premium" | "idNo2" | "teamCode">
) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("supplier_relations")
    .update({ segmentation: patch.segmentation, premium: patch.premium, id_no_2: patch.idNo2, team_code: patch.teamCode })
    .eq("id", relationId);
  if (error) throw new Error(`Saving the classification failed: ${error.message}`);
}

/** The person who owns this relation. Always a person, never a team (LYNK-115). */
export async function setRelationOwnerDb(relationId: string, ownerUserId: string | null) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("supplier_relations")
    .update({ owner_user_id: ownerUserId })
    .eq("id", relationId);
  if (error) throw new Error(`Saving the owner failed: ${error.message}`);
}

/**
 * One entry in a supplier's profile history. Returns the entry as stored (or
 * as it would be, without Supabase) so the caller can show it straight away.
 */
export async function insertSupplierActivityDb(entry: Omit<ActivityEntry, "id"> & { entityName: string }): Promise<ActivityEntry> {
  const local: ActivityEntry = { ...entry, id: `local-${Date.now()}` };
  if (!isSupabaseConfigured) return local;
  const { data, error } = await supabase
    .from("activity_log")
    .insert({
      occurred_at: entry.occurredAt,
      actor: entry.actor,
      entity_name: entry.entityName,
      supplier_id: entry.supplierId,
      principal_id: entry.principalId,
      action: entry.action,
      detail: entry.detail,
      tone: entry.tone,
      kind: entry.kind,
    })
    .select(ACTIVITY_COLUMNS)
    .maybeSingle();
  if (error) {
    console.error("[Lynk] insertSupplierActivityDb failed:", error.message);
    return local;
  }
  return data ? mapSupplierActivity(data as SupplierActivityRow) : local;
}

/* ---------------------------------------------------------------------- */
/* Fetch                                                                   */
/* ---------------------------------------------------------------------- */

export async function fetchAllData(): Promise<LynkDataset> {
  if (!isSupabaseConfigured) {
    // No Supabase project configured yet — keep the prototype working with
    // the original in-memory mock data (src/data.ts) until VITE_SUPABASE_URL
    // / VITE_SUPABASE_ANON_KEY are set. See .env.example.
    console.info(
      "[Lynk] Supabase env vars not set — using static mock data from src/data.ts (no persistence)."
    );
    return getStaticDataset();
  }

  const [
    suppliersRes,
    ticketsRes,
    docsRes,
    contractsRes,
    dgrRes,
    onbRes,
    catRes,
    catSuppliersRes,
    chatRes,
    chatReadsRes,
    usersRes,
    associatesRes,
    relationsRes,
    activityRes,
  ] = await Promise.all([
    supabase.from("suppliers").select("*").order("name"),
    supabase.from("tickets").select("*"),
    supabase.from("supplier_docs").select("*"),
    supabase.from("contracts").select("*"),
    supabase.from("data_governance_requests").select("*"),
    supabase.from("onboarding_cases").select("*"),
    supabase.from("catalogues").select("*"),
    supabase.from("catalogue_suppliers").select("*"),
    supabase.from("chat_messages").select("*").order("created_at"),
    supabase.from("chat_reads").select("*"),
    supabase.from("users").select("*").order("name"),
    supabase.from("supplier_associates").select("*").order("supplier_id").order("is_hq", { ascending: false }),
    fetchPortalRelations(),
    supabase
      .from("activity_log")
      .select(ACTIVITY_COLUMNS)
      .not("supplier_id", "is", null)
      // This tenant's relation history only — another principal's entries never load.
      .or(`principal_id.eq.${staticData.PRINCIPAL_ID},principal_id.is.null`)
      .order("occurred_at", { ascending: false }),
  ]);

  const firstError = [
    suppliersRes,
    ticketsRes,
    docsRes,
    contractsRes,
    dgrRes,
    onbRes,
    catRes,
    catSuppliersRes,
  ].find((r) => r.error)?.error;
  if (firstError) {
    throw new Error(`Supabase fetch failed: ${firstError.message}`);
  }

  /* The chat tables arrive with their own migration, which has to be pasted into
     the SQL editor by hand. Until that happens the two queries above fail while
     everything else is fine, so chat falls back to the static threads rather
     than taking the whole app down — the same tolerance the document-metadata
     columns already get. */
  const chatTablesMissing = Boolean(chatRes.error || chatReadsRes.error);
  if (chatTablesMissing) {
    console.warn(
      "[Lynk] chat tables unavailable, using static threads:",
      (chatRes.error ?? chatReadsRes.error)?.message,
      "— run supabase/migrations/2026-10-08_add_chat.sql"
    );
  }

  /* Same tolerance for the users table (2026-11-19 migration): without it the
     picker offers the static staff list and assignments live for the session. */
  const usersMissing = Boolean(usersRes.error) || (usersRes.data ?? []).length === 0;
  if (usersMissing) {
    console.warn(
      "[Lynk] users table unavailable or empty, using static staff list:",
      usersRes.error?.message ?? "no rows",
      "— run supabase/migrations/2026-11-19_add_ticket_assignees.sql"
    );
  }

  /* Same tolerance for the LYNK-122 tables: until
     2026-12-01_supplier_associates_and_relations.sql has run, company data,
     relations and profile activity come from the static mirror in src/data.ts. */
  const associatesMissing = Boolean(associatesRes.error || relationsRes.error || activityRes.error);
  if (associatesMissing) {
    console.warn(
      "[Lynk] supplier associates / relations unavailable, using static mirror:",
      (associatesRes.error ?? relationsRes.error ?? activityRes.error)?.message,
      "— run supabase/migrations/2026-12-01_supplier_associates_and_relations.sql"
    );
  }

  const catSuppliers = catSuppliersRes.data ?? [];
  const suppliers = (suppliersRes.data ?? []).map(mapSupplier);
  const tickets = (ticketsRes.data ?? []).map(mapTicket);
  const docs = (docsRes.data ?? []).map(mapDoc);
  const contracts = (contractsRes.data ?? []).map(mapContract);
  const dataGovernanceRequests = (dgrRes.data ?? []).map(mapDgr);
  const onboardingCases = (onbRes.data ?? []).map(mapOnboarding);
  const catalogues = (catRes.data ?? []).map((c) =>
    mapCatalogue(c, catSuppliers.filter((cs) => cs.catalogue_id === c.id))
  );

  // Common early setup state: Supabase env vars are set, but tables are still
  // empty / blocked by RLS for anon reads. Keep the prototype usable.
  const allTablesEmpty =
    suppliers.length === 0 &&
    tickets.length === 0 &&
    docs.length === 0 &&
    contracts.length === 0 &&
    dataGovernanceRequests.length === 0 &&
    onboardingCases.length === 0 &&
    catalogues.length === 0;
  if (allTablesEmpty) {
    console.warn(
      "[Lynk] Supabase returned no rows for all datasets — using static mock data from src/data.ts."
    );
    return getStaticDataset();
  }

  return scopeToTenant({
    suppliers,
    tickets,
    docs,
    contracts,
    dataGovernanceRequests,
    onboardingCases,
    catalogues,
    chatMessages: chatTablesMissing
      ? staticData.CHAT_MESSAGES
      : (chatRes.data ?? []).map(mapChatMessage),
    chatReads: chatTablesMissing ? [] : (chatReadsRes.data ?? []).map(mapChatRead),
    users: usersMissing ? staticData.USERS : (usersRes.data ?? []).map(mapUser),
    associates: associatesMissing
      ? staticData.SUPPLIER_ASSOCIATES
      : ((associatesRes.data ?? []) as SupplierAssociateRow[]).map(mapAssociate),
    relations: associatesMissing
      ? staticData.SUPPLIER_RELATIONS
      : ((relationsRes.data ?? []) as PortalSupplierRelationRow[]).map(mapPortalRelation),
    supplierActivity: associatesMissing
      ? staticData.supplierActivitySeed()
      : ((activityRes.data ?? []) as SupplierActivityRow[]).map(mapSupplierActivity),
  });
}

/* ---------------------------------------------------------------------- */
/* Mutations — every one is a no-op (besides a console note) when Supabase */
/* isn't configured, so the app never throws before the project exists.   */
/* ---------------------------------------------------------------------- */

export async function setTicketStatusDb(ticketId: string, status: TicketStatus) {
  if (!isSupabaseConfigured) return;
  const resolved = status === "Resolved";
  const resolved_at = resolved ? new Date().toISOString() : null;
  // Try to persist the full workflow status. If the `status` column doesn't
  // exist yet (migration pending), fall back to the legacy `resolved` flag so
  // resolutions still stick — To do / In progress just won't survive a reload
  // until the column is added.
  const { error } = await supabase
    .from("tickets")
    .update({ status, resolved, resolved_at })
    .eq("id", ticketId);
  if (!error) return;
  const { error: fallbackError } = await supabase
    .from("tickets")
    .update({ resolved, resolved_at })
    .eq("id", ticketId);
  if (fallbackError) console.error("[Lynk] setTicketStatusDb failed:", fallbackError.message);
}

/** Sets or clears a ticket's single assignee. Without the migration the column
 * is missing: the change then lives for the session only, with a warning. */
export async function setTicketAssigneeDb(ticketId: string, assigneeId: string | null) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from("tickets").update({ assignee_id: assigneeId }).eq("id", ticketId);
  if (error) {
    console.warn(
      "[Lynk] setTicketAssigneeDb failed:",
      error.message,
      "— run supabase/migrations/2026-11-19_add_ticket_assignees.sql"
    );
  }
}

/**
 * Updates one row, writing `extra` (columns added by a migration that may not
 * have been run yet) alongside `base`. If the extra columns are missing the
 * row is still updated with `base`, so the action itself never fails on them.
 * See supabase/migrations/2026-11-25_ticket_panel_dates_and_reviews.sql.
 */
async function updateWithOptionalColumns(
  table: string,
  id: string,
  base: Record<string, unknown>,
  extra: Record<string, unknown>
) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from(table).update({ ...base, ...extra }).eq("id", id);
  if (!error) return;
  console.warn(`[Lynk] ${table}: saving without ${Object.keys(extra).join(", ")} —`, error.message);
  if (Object.keys(base).length === 0) return;
  const { error: fallbackError } = await supabase.from(table).update(base).eq("id", id);
  if (fallbackError) console.error(`[Lynk] ${table} update failed:`, fallbackError.message);
}

/** Today as a stored display date: "25 Nov 2026". */
export function todayDisplayDate(now = new Date()): string {
  return displayExpiry(now.toISOString().slice(0, 10));
}

/** A data change moves through the four-eyes review. */
export async function setDataChangeDb(
  requestId: string,
  patch: {
    status: DataGovernanceRequest["status"];
    approvalStep: 1 | 2;
    endorsedBy?: string;
    endorsedAt?: string;
    rejectionReason?: string;
  }
) {
  const extra: Record<string, unknown> = {};
  if (patch.endorsedBy !== undefined) extra.endorsed_by = patch.endorsedBy;
  if (patch.endorsedAt !== undefined) extra.endorsed_at = patch.endorsedAt;
  if (patch.rejectionReason !== undefined) extra.rejection_reason = patch.rejectionReason;
  await updateWithOptionalColumns(
    "data_governance_requests",
    requestId,
    { status: patch.status, approval_step: patch.approvalStep },
    extra
  );
}

/** Contact email and reminder date of an onboarding case. */
export async function updateOnboardingCaseDb(caseId: string, patch: { email?: string; lastReminderAt?: string }) {
  await updateWithOptionalColumns(
    "onboarding_cases",
    caseId,
    patch.email !== undefined ? { email: patch.email } : {},
    patch.lastReminderAt !== undefined ? { last_reminder_at: patch.lastReminderAt } : {}
  );
}

/** A renewal contract went out: the contract waits for the supplier's signature. */
export async function renewContractDb(contractId: string, sentAt: string) {
  await updateWithOptionalColumns(
    "contracts",
    contractId,
    { status: "Renewal in Progress" },
    { renewal_sent_at: sentAt }
  );
}

/**
 * Accepting an uploaded renewal makes it the current document: its expiry and
 * file replace the old ones, and the renewal slot is emptied.
 */
export async function acceptRenewalDb(doc: SupplierDoc, daysUntilExpiry: number | undefined) {
  if (!isSupabaseConfigured) return;
  const r = doc.renewal;
  const patch: Record<string, unknown> = { status: "valid", renewal: null };
  if (r?.validUntil) {
    patch.expiry_date = r.validUntil;
    if (daysUntilExpiry !== undefined) patch.days_until_expiry = daysUntilExpiry;
  }
  if (r?.filePath) {
    patch.file_path = r.filePath;
    patch.file_url = r.fileUrl ?? null;
  }
  const { error } = await supabase.from("supplier_docs").update(patch).eq("id", doc.id);
  if (error) console.error("[Lynk] acceptRenewalDb failed:", error.message);
}

/**
 * Writes a review decision from the document review lightbox: status, check
 * result, history and the four-eyes first approval.
 */
export async function setDocDecisionDb(
  docId: string,
  patch: Pick<SupplierDoc, "status" | "history" | "checkResult" | "firstApprovedBy" | "firstApprovedAt">
) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("supplier_docs")
    .update({
      status: patch.status,
      history: patch.history,
      check_result: patch.checkResult ?? null,
      first_approved_by: patch.firstApprovedBy ?? null,
      first_approved_at: patch.firstApprovedAt ?? null,
    })
    .eq("id", docId);
  if (error) throw new Error(error.message);
}

/** A required document the supplier has not uploaded: the request becomes a row. */
export async function insertRequestedDocDb(doc: SupplierDoc) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from("supplier_docs").insert({
    id: doc.id,
    supplier_id: doc.supplierId,
    supplier_name: doc.supplierName,
    trade: doc.trade,
    document_name: doc.documentName,
    document_category: doc.documentCategory || null,
    expiry_date: null,
    days_until_expiry: 0,
    status: doc.status,
    status_note: doc.statusNote ?? null,
    history: doc.history,
  });
  if (error) throw new Error(error.message);
}

export async function setDocStatusDb(docId: string, status: DocStatus) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("supplier_docs")
    .update({ status, renewal: null })
    .eq("id", docId);
  if (error) console.error("[Lynk] setDocStatusDb failed:", error.message);
}

/**
 * An onboarding case always needs a matching `suppliers` row. Two things depend
 * on it: `supplier_docs.supplier_id` is a foreign key onto suppliers(id), and
 * the prospect's own wizard writes its company profile onto that row. Inviting
 * a prospect used to create only the case, so the prospect's first document
 * upload failed the foreign key and the company-info save silently updated no
 * rows. Created as `Prospect`; the wizard fills in the real details.
 */
async function ensureProspectSupplier(c: OnboardingCase) {
  const supplierId = onboardingSupplierId(c.id);
  const contacts =
    c.contactName && c.contactName !== "—"
      ? [{ name: c.contactName, role: "Contact", email: c.email ?? "", phone: "", primary: true }]
      : [];
  const { error } = await supabase.from("suppliers").upsert(
    {
      id: supplierId,
      name: c.companyName,
      stage: "Prospect",
      // Not asked for at invite time; the prospect supplies them in the wizard.
      trade: "—",
      region: "—",
      compliance: "Pending Review",
      open_tickets: 0,
      contacts,
      regions_served: [],
      capabilities: [],
      last_active: "Invited",
    },
    // Never clobber an existing supplier — a re-invite must not reset their data.
    { onConflict: "id", ignoreDuplicates: true }
  );
  if (error) console.error("[Lynk] ensureProspectSupplier failed:", error.message);
  // Its head office, so the wizard and the review read and write one record.
  const { error: hqError } = await supabase.from("supplier_associates").upsert(
    {
      id: `${supplierId}-hq`,
      supplier_id: supplierId,
      is_hq: true,
      legal_name: c.companyName,
      contacts: contacts.map((p) => ({
        name: p.name,
        function: p.role,
        area: null,
        phone: null,
        extension: null,
        mobile: null,
        email: p.email || null,
        primary: true,
      })),
      bank_accounts: [],
    },
    { onConflict: "id", ignoreDuplicates: true }
  );
  if (hqError) console.warn("[Lynk] ensureProspectSupplier (head office) failed:", hqError.message);
}

export async function insertOnboardingCaseDb(c: OnboardingCase) {
  if (!isSupabaseConfigured) return;
  // Must exist before the case: the prospect's uploads reference it.
  await ensureProspectSupplier(c);
  const { error } = await supabase.from("onboarding_cases").insert({
    id: c.id,
    company_name: c.companyName,
    contact_name: c.contactName,
    status: c.status,
    days_no_response: c.daysNoResponse,
    criticality: c.criticality,
    email: c.email ?? null,
    invite_token: c.inviteToken ?? null,
  });
  if (error) console.error("[Lynk] insertOnboardingCaseDb failed:", error.message);
  else if (c.invitedAt) await updateWithOptionalColumns("onboarding_cases", c.id, {}, { invited_at: c.invitedAt });
}

/**
 * Removes an onboarding case for good — the record-keeping counterpart to
 * rejecting one (a rejection is a decision the supplier is told about and stays
 * on file; a deletion is the case never having been part of the pipeline).
 *
 * A case invited through Lynk owns a `suppliers` row that exists only to carry
 * its uploads, so deleting the case takes that prospect and its documents with
 * it — otherwise a nameless Prospect lingers in the supplier list. A prospect
 * that was already **accepted** is a real supplier: only the case is removed.
 *
 * Storage objects are left behind on purpose: the bucket policy grants no
 * DELETE, and the rows are the authority on what exists.
 */
export async function deleteOnboardingCaseDb(
  caseId: string
): Promise<{ removedProspect: boolean; removedDocs: number }> {
  const supplierId = onboardingSupplierId(caseId);
  if (!isSupabaseConfigured) return { removedProspect: false, removedDocs: 0 };

  const { data: supplier } = await supabase
    .from("suppliers")
    .select("id, stage")
    .eq("id", supplierId)
    .maybeSingle();
  const isUnactivatedProspect = supplier?.stage === "Prospect";

  let removedDocs = 0;
  if (isUnactivatedProspect) {
    // Documents first: supplier_docs.supplier_id is a foreign key onto suppliers.
    const { data: docs, error: docsError } = await supabase
      .from("supplier_docs")
      .delete()
      .eq("supplier_id", supplierId)
      .select("id");
    if (docsError) throw new Error(`Deleting the prospect's documents failed: ${docsError.message}`);
    removedDocs = docs?.length ?? 0;

    const { error: supError } = await supabase.from("suppliers").delete().eq("id", supplierId);
    if (supError) throw new Error(`Deleting the prospect failed: ${supError.message}`);
  }

  const { error } = await supabase.from("onboarding_cases").delete().eq("id", caseId);
  if (error) throw new Error(`Deleting the onboarding case failed: ${error.message}`);

  return { removedProspect: isUnactivatedProspect, removedDocs };
}

// Resolves a magic-link click (?invite=<token>) back to its onboarding case.
// Used on app load — see App.tsx. Only works when Supabase is configured;
// on the static-mock fallback there's nothing to look up (mock cases have no
// real tokens), so callers should treat a null result as "not found."
export async function getOnboardingCaseByToken(token: string): Promise<OnboardingCase | null> {
  if (!isSupabaseConfigured || !token) return null;
  const { data, error } = await supabase
    .from("onboarding_cases")
    .select("*")
    .eq("invite_token", token)
    .maybeSingle();
  if (error) {
    console.error("[Lynk] getOnboardingCaseByToken failed:", error.message);
    return null;
  }
  return data ? mapOnboarding(data) : null;
}

export async function upsertCatalogueDb(c: Catalogue) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from("catalogues").upsert({
    id: c.id,
    name: c.name,
    trade: c.trade,
    region: c.region,
    status: c.status,
    version_label: c.versionLabel,
    current_version: c.currentVersion,
    awaiting_first_response: c.awaitingFirstResponse,
    valid_from: c.validFrom,
    valid_to: c.validTo,
    response_model: c.responseModel,
    services: c.services,
    versions: c.versions,
  });
  if (error) {
    console.error("[Lynk] upsertCatalogueDb failed:", error.message);
    return;
  }
  // Replace this catalogue's supplier rows wholesale — simpler and safe for
  // the low write-volume this prototype sees.
  await supabase.from("catalogue_suppliers").delete().eq("catalogue_id", c.id);
  if (c.suppliers.length > 0) {
    const { error: supErr } = await supabase.from("catalogue_suppliers").insert(
      c.suppliers.map((s) => ({
        catalogue_id: c.id,
        supplier_ref: s.id,
        name: s.name,
        region: s.region,
        confirmed: s.confirmed,
      }))
    );
    if (supErr) console.error("[Lynk] upsertCatalogueDb (suppliers) failed:", supErr.message);
  }
}

const DOCUMENTS_BUCKET = "supplier-documents";

/**
 * Supplier-portal upload: pushes a PDF to Storage and inserts a matching
 * supplier_docs row as `pending-review` (a supplier-submitted compliance doc is
 * NOT self-certified — the Procurement Manager reviews it). Returns the new
 * SupplierDoc so the caller can show it immediately; the same row is read back
 * by the PM app from the shared table.
 */
const docSlug = (s: string) =>
  s.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").toLowerCase();

/**
 * `supplier_docs.expiry_date` holds free text as printed on the document
 * ("31 Jan 2027", "Ongoing"), and every view shows it verbatim. A date input
 * gives ISO, so it is written in the same shape as everything else rather than
 * reading `2028-01-31` next to `31 Jan 2027`.
 */
export const displayExpiry = (v?: string) => {
  if (!v) return "";
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!iso) return v;
  const [, y, m, d] = iso;
  const month = new Date(`${y}-${m}-01T00:00:00Z`).toLocaleString("en-GB", {
    month: "short",
    timeZone: "UTC",
  });
  return `${Number(d)} ${month} ${y}`;
};

export async function uploadSupplierDocument(params: {
  file: File;
  supplierId: string;
  supplierName: string;
  trade?: string;
  documentName?: string;
  /** Metadata the uploader reviewed and confirmed (type, issuer, validity). */
  metadata?: {
    documentType?: string;
    issuingInstitution?: string;
    expiryDate?: string;
    doesNotExpire?: boolean;
  };
  /**
   * The supplier's current, accepted document of this type. A new upload is
   * then a renewal: it waits in `renewal` for review, and the current document
   * — its expiry and file — stays what counts until the renewal is accepted.
   */
  renewalOf?: SupplierDoc;
}): Promise<SupplierDoc> {
  const { file, supplierId, supplierName, trade = "", documentName, metadata, renewalOf } = params;
  const name = documentName || file.name.replace(/\.pdf$/i, "");
  const slug = docSlug(name);
  if (renewalOf) return uploadRenewal(file, renewalOf, supplierName, metadata);
  // Deterministic per (supplier, document type): a new upload of the same type
  // REPLACES the previous version rather than piling up duplicates.
  const id = `doc-${supplierId}-${slug}`;
  const uploadedAt = new Date().toISOString();

  const doc: SupplierDoc = {
    id,
    supplierId,
    supplierName,
    trade,
    documentName: name,
    documentCategory: metadata?.documentType || "Uploaded",
    expiryDate: metadata?.doesNotExpire ? "" : displayExpiry(metadata?.expiryDate),
    daysUntilExpiry: 0,
    status: "pending-review",
    statusNote: "Uploaded by supplier — awaiting review.",
    history: [{ date: uploadedAt, event: `${name} uploaded`, actor: supplierName, type: "upload" }],
    documentType: metadata?.documentType,
    issuingInstitution: metadata?.issuingInstitution,
    doesNotExpire: metadata?.doesNotExpire ?? false,
    // The uploader reviewed the pre-filled values before submitting.
    metadataConfirmed: Boolean(metadata),
  };

  // No Supabase → return the in-memory doc so the prototype still demos.
  if (!isSupabaseConfigured) return doc;

  // Unique object path per upload: the bucket policy grants INSERT only, so
  // overwriting an existing object (upsert → UPDATE) is rejected by RLS. The
  // supplier_docs row below is the authority on which file is current; older
  // objects are simply no longer referenced.
  const storagePath = `${supplierId}/${slug}-${Date.now()}.pdf`;
  const { error: uploadError } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(storagePath, file, { contentType: "application/pdf" });
  if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

  const { data: pub } = supabase.storage.from(DOCUMENTS_BUCKET).getPublicUrl(storagePath);
  doc.filePath = storagePath;
  doc.fileUrl = pub.publicUrl;

  // Supersede ANY existing document of this type for this supplier (older
  // timestamped rows, seeded rows, etc.), then write the single current version.
  await supabase.from("supplier_docs").delete().eq("supplier_id", supplierId).eq("document_name", name);

  const base = {
    id: doc.id,
    supplier_id: supplierId,
    supplier_name: supplierName,
    trade,
    document_name: name,
    document_category: doc.documentCategory,
    expiry_date: doc.expiryDate || null,
    days_until_expiry: 0,
    status: doc.status,
    status_note: doc.statusNote,
    history: doc.history,
    file_path: doc.filePath,
    file_url: doc.fileUrl,
  };

  const { error: insertError } = await supabase.from("supplier_docs").insert({
    ...base,
    document_type: doc.documentType ?? null,
    issuing_institution: doc.issuingInstitution ?? null,
    does_not_expire: doc.doesNotExpire ?? false,
    metadata_confirmed: doc.metadataConfirmed ?? false,
  });
  if (!insertError) return doc;

  // Metadata columns may not exist yet (migration pending) — fall back to the
  // base row so uploads still work. See supabase/migrations/…_add_document_metadata.sql
  console.warn("[Lynk] document metadata columns unavailable, saving without them:", insertError.message);
  const { error: fallbackError } = await supabase.from("supplier_docs").insert(base);
  if (fallbackError) throw new Error(`Saving document failed: ${fallbackError.message}`);

  return doc;
}

function formatFileSizeKb(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function uploadRenewal(
  file: File,
  current: SupplierDoc,
  uploadedBy: string,
  metadata?: { expiryDate?: string; doesNotExpire?: boolean }
): Promise<SupplierDoc> {
  const uploadedAt = todayDisplayDate();
  const renewal: RenewalUpload = {
    fileName: file.name,
    fileSize: formatFileSizeKb(file.size),
    uploadedAt,
    uploadedBy,
    validUntil: metadata?.doesNotExpire ? undefined : displayExpiry(metadata?.expiryDate) || undefined,
  };
  const doc: SupplierDoc = {
    ...current,
    status: "pending-review",
    statusNote: "Renewal uploaded by supplier — awaiting review.",
    renewal,
    history: [
      ...current.history,
      { date: uploadedAt, event: "Renewal document uploaded by supplier", actor: uploadedBy, type: "upload" },
    ],
  };
  if (!isSupabaseConfigured) return doc;

  const storagePath = `${current.supplierId}/${docSlug(current.documentName)}-renewal-${Date.now()}.pdf`;
  const { error: uploadError } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(storagePath, file, { contentType: "application/pdf" });
  if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);
  renewal.filePath = storagePath;
  renewal.fileUrl = supabase.storage.from(DOCUMENTS_BUCKET).getPublicUrl(storagePath).data.publicUrl;

  const { error } = await supabase
    .from("supplier_docs")
    .update({ status: doc.status, status_note: doc.statusNote, renewal, history: doc.history })
    .eq("id", current.id);
  if (error) throw new Error(`Saving the renewal failed: ${error.message}`);
  return doc;
}

/** Per-document review decision (PM approves or declines one uploaded doc).
 *   approve → status "valid"
 *   decline → status "rejected-resubmit" + note (feedback shown to supplier) */
export async function setDocReviewDb(docId: string, status: DocStatus, note: string | null) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("supplier_docs")
    .update({ status, status_note: note })
    .eq("id", docId);
  if (error) console.error("[Lynk] setDocReviewDb failed:", error.message);
}

/**
 * Supplier-side correction of what a document *says* — type, issuer, validity —
 * without touching the file itself. Values entered here are human-confirmed, so
 * they outrank anything `pdf-metadata` read out of the text layer.
 *
 * Editing the details of an already-approved document invalidates that approval,
 * so the caller passes the reset status/note; the file stays as it is.
 */
export async function updateSupplierDocMetadataDb(
  docId: string,
  patch: {
    documentType?: string;
    issuingInstitution?: string;
    expiryDate?: string;
    doesNotExpire?: boolean;
    documentCategory?: string;
    status?: DocStatus;
    statusNote?: string | null;
    history?: ComplianceEvent[];
  }
) {
  if (!isSupabaseConfigured) return;
  const base: Record<string, unknown> = {
    expiry_date: patch.doesNotExpire ? null : displayExpiry(patch.expiryDate) || null,
  };
  if (patch.documentCategory !== undefined) base.document_category = patch.documentCategory;
  if (patch.status !== undefined) base.status = patch.status;
  if (patch.statusNote !== undefined) base.status_note = patch.statusNote;
  if (patch.history !== undefined) base.history = patch.history;

  const { error } = await supabase
    .from("supplier_docs")
    .update({
      ...base,
      document_type: patch.documentType ?? null,
      issuing_institution: patch.issuingInstitution ?? null,
      does_not_expire: patch.doesNotExpire ?? false,
      metadata_confirmed: true,
    })
    .eq("id", docId);
  if (!error) return;

  // Same fallback as the upload path: the metadata columns may not exist yet, in
  // which case category + expiry are all the schema can hold. See
  // supabase/migrations/…_add_document_metadata.sql — until it is applied, the
  // type/issuer the supplier confirms here cannot be stored.
  console.warn("[Lynk] document metadata columns unavailable, saving without them:", error.message);
  const { error: fallbackError } = await supabase.from("supplier_docs").update(base).eq("id", docId);
  if (fallbackError) throw new Error(`Saving the document details failed: ${fallbackError.message}`);
}

/**
 * Removes an uploaded document. The `supplier_docs` row is the authority on what
 * exists, so deleting it is what makes the document gone; the Storage object is
 * removed on a best-effort basis only — the bucket policy grants SELECT/INSERT
 * but no DELETE, so an orphaned object is expected and harmless.
 */
export async function deleteSupplierDocumentDb(docId: string, filePath?: string) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from("supplier_docs").delete().eq("id", docId);
  if (error) throw new Error(`Deleting the document failed: ${error.message}`);
  if (filePath) {
    const { error: rmError } = await supabase.storage.from(DOCUMENTS_BUCKET).remove([filePath]);
    if (rmError) console.warn("[Lynk] storage object kept (no delete policy):", rmError.message);
  }
}

/** App shape → `supplier_associates` row (the inverse of mapAssociate). */
export function associateToRow(a: SupplierAssociate): SupplierAssociateRow {
  return {
    id: a.id,
    supplier_id: a.supplierId,
    is_hq: a.isHq,
    branch_name: a.branchName,
    legal_name: a.legalName,
    legal_form: a.legalForm,
    industry: a.industry,
    vat_id: a.vatId,
    tax_number: a.taxNumber,
    register_no: a.registerNo,
    register_court: a.registerCourt,
    website: a.website,
    street: a.street,
    postcode: a.postcode,
    city: a.city,
    country: a.country,
    phone: a.phone,
    email: a.email,
    correspondence_language: a.correspondenceLanguage,
    onboarding_status: a.onboardingStatus,
    contacts: a.contacts,
    bank_accounts: a.bankAccounts
      ? a.bankAccounts.map((b) => ({
          purpose: b.purpose,
          holder: b.holder,
          iban: b.iban,
          bic: b.bic,
          bank_name: b.bankName,
          valid_from: b.validFrom,
          valid_until: b.validUntil,
          approval_status: b.approvalStatus,
          approvals: b.approvals,
          approvals_required: b.approvalsRequired,
        }))
      : null,
    services: a.services
      ? a.services.map((x) => ({
          marketplace: x.marketplace,
          category: x.category,
          service: x.service,
          pricing_type: x.pricingType,
          price: x.price,
          unit: x.unit,
          available: x.available,
        }))
      : null,
    regions: a.regions
      ? a.regions.map((r) => ({ country: r.country, state: r.state, district: r.district, zip_codes: r.zipCodes }))
      : null,
  };
}

/**
 * Saves a supplier's company profile — portal Company Details and the prospect
 * wizard both end up here. The head-office associate is the record; the old
 * `suppliers` columns (name, vat_id, address, iban, contacts) are written too,
 * because other screens still read them, until they are dropped.
 */
export async function updateSupplierProfileDb(
  hq: SupplierAssociate,
  sync: { name: string; vatId?: string; address?: string; iban?: string; contacts: Contact[] }
) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("supplier_associates")
    .upsert({ ...associateToRow(hq), updated_at: new Date().toISOString() }, { onConflict: "id" });
  if (error) console.error("[Lynk] updateSupplierProfileDb (associate) failed:", error.message);

  const { error: supError } = await supabase
    .from("suppliers")
    .update({
      name: sync.name,
      vat_id: sync.vatId ?? null,
      address: sync.address ?? null,
      iban: sync.iban ?? null,
      contacts: sync.contacts,
    })
    .eq("id", hq.supplierId);
  if (supError) console.error("[Lynk] updateSupplierProfileDb (suppliers) failed:", supError.message);
}

export { relationshipId, parseRelationshipId } from "./relationship";

/** Deterministic onboarding-case id for a prospect, so submitting is idempotent
 * (re-submitting updates the same row instead of creating duplicates). */
export const onboardingCaseId = (supplierId: string) => `onb-${supplierId}`;
/** Inverse of onboardingCaseId — the supplier a case belongs to. */
export const onboardingSupplierId = (caseId: string) => caseId.replace(/^onb-/, "");

/**
 * Records the prospect's acceptance of the Terms & Conditions: who, which
 * version, and when. Nothing may be saved for them until this succeeds, so a
 * failure is thrown rather than logged — the caller must surface it instead of
 * letting the prospect proceed on an acceptance that was never stored.
 */
export async function acceptTermsDb(supplierId: string, version: string, acceptedBy: string) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("suppliers")
    .update({
      terms_accepted_at: new Date().toISOString(),
      terms_version: version,
      terms_accepted_by: acceptedBy,
    })
    .eq("id", supplierId);
  if (error) {
    throw new Error(
      `Could not record your acceptance: ${error.message}. ` +
        "If this mentions a missing column, run supabase/migrations/2026-07-31_add_terms_acceptance.sql."
    );
  }
}

/** Onboarding: mark a prospect's submission as received. Flags the supplier as
 * `Pending Review`, adds/updates the prospect's row in the Procurement Manager's
 * Onboarding list, and records the submission in the activity log — the company
 * data + documents are already persisted by this point, so the whole application
 * is now in the database. */
export async function submitProspectForReviewDb(
  supplierId: string,
  supplierName: string,
  contactName: string
) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("suppliers")
    .update({ compliance: "Pending Review" })
    .eq("id", supplierId);
  if (error) console.error("[Lynk] submitProspectForReviewDb failed:", error.message);

  const { error: onbError } = await supabase.from("onboarding_cases").upsert({
    id: onboardingCaseId(supplierId),
    company_name: supplierName,
    contact_name: contactName,
    status: "In Review",
    days_no_response: 0,
    criticality: "medium",
  });
  if (onbError) console.error("[Lynk] submitProspectForReviewDb (onboarding_case) failed:", onbError.message);

  await logActivity(supplierName, "Onboarding submitted for review");
}

export type ProspectDecision = "accept" | "changes" | "reject";

/** PM review outcome for a prospect's onboarding submission (see the onboarding
 * flow diagram). Persists the state transition:
 *   • accept  → supplier goes live (stage Prospect→Supplier), case "Accepted"
 *   • changes → case "Changes Requested" (prospect loops back to edit/resubmit)
 *   • reject  → case "Rejected" (terminal)
 * `note` is the PM's feedback/reason and is recorded in the activity log. */
export async function reviewProspectDb(
  supplierId: string,
  supplierName: string,
  decision: ProspectDecision,
  note?: string
) {
  if (!isSupabaseConfigured) return;

  if (decision === "accept") {
    const { error } = await supabase
      .from("suppliers")
      .update({ stage: "Supplier", compliance: "Fully Compliant" })
      .eq("id", supplierId);
    if (error) console.error("[Lynk] reviewProspectDb (accept) failed:", error.message);
  }

  const status =
    decision === "accept" ? "Accepted" : decision === "changes" ? "Changes Requested" : "Rejected";
  const { error: onbError } = await supabase
    .from("onboarding_cases")
    .update({ status })
    .eq("id", onboardingCaseId(supplierId));
  if (onbError) console.error("[Lynk] reviewProspectDb (case) failed:", onbError.message);

  const action =
    decision === "accept"
      ? "Onboarding accepted — supplier activated"
      : decision === "changes"
        ? "Changes requested"
        : "Application rejected";
  await logActivity(supplierName, action, note);
}

/**
 * Revoke a prospect's invitation: the case stays for editing and re-sending, but
 * the magic link is deactivated so the old link can no longer be used.
 */
export async function revokeInvitationDb(caseId: string, supplierName: string) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("onboarding_cases")
    .update({ status: "Draft", invite_token: null })
    .eq("id", caseId);
  if (error) console.error("[Lynk] revokeInvitationDb failed:", error.message);
  await logActivity(supplierName, "Invitation revoked — magic link deactivated");
}

/**
 * Send the Principal's contract + selected service catalogues to a prospect.
 * Moves the case to "Contract Sent (Pending Signature)" — onboarding is not
 * finished until the supplier signs.
 */
export async function sendContractDb(
  supplierId: string,
  supplierName: string,
  contractName: string,
  catalogueNames: string[]
) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("onboarding_cases")
    .update({ status: "Contract Sent (Pending Signature)" })
    .eq("id", onboardingCaseId(supplierId));
  if (error) console.error("[Lynk] sendContractDb failed:", error.message);
  const docs = [contractName, ...catalogueNames].join(", ");
  await logActivity(supplierName, "Contract and service catalogues sent for signature", docs);
}

/**
 * Reset the onboarding process — sends a dead-end case (e.g. Rejected) back to
 * the invited/awaiting state so it can restart from a clean application. The
 * existing invite record (and its magic link/token) is reused, not reissued.
 * NOTE: clearing previously submitted documents/answers is a further backend
 * step; this restores the *status* so the flow can be re-run.
 */
export async function resetProspectDb(supplierId: string, supplierName: string) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from("onboarding_cases")
    .update({ status: "Pending" })
    .eq("id", onboardingCaseId(supplierId));
  if (error) console.error("[Lynk] resetProspectDb failed:", error.message);
  await logActivity(supplierName, "Onboarding reset — returned to invited state");
}

/* ---------------------------------------------------------------------- */
/* Chat                                                                     */
/* ---------------------------------------------------------------------- */

/**
 * Appends one message. Insert-only by design (requirement 2): there is no
 * update or delete counterpart anywhere in this module, and the production RLS
 * block in the migration grants neither.
 *
 * Returns the row it wrote so the caller can show it immediately; on the static
 * fallback it returns the same shape without persisting, so the prototype demos
 * without a Supabase project.
 */
export async function insertChatMessageDb(message: ChatMessage): Promise<ChatMessage> {
  if (!isSupabaseConfigured) return message;

  const { data, error } = await supabase
    .from("chat_messages")
    .insert({
      id: message.id,
      relationship_id: message.relationshipId,
      author_side: message.authorSide,
      author_name: message.authorName,
      author_company: message.authorCompany,
      author_role: message.authorRole ?? null,
      body: message.body,
      context_type: message.context?.type ?? null,
      context_id: message.context?.id ?? null,
      context_label: message.context?.label ?? null,
    })
    .select()
    .maybeSingle();

  if (error) {
    // Same tolerance as the fetch: without the migration the message lives for
    // the session only, rather than throwing in the composer's face.
    console.warn("[Lynk] insertChatMessageDb failed:", error.message);
    return message;
  }
  return data ? mapChatMessage(data) : message;
}

/** Marks everything up to now as read for one side of one relationship.
 * Clears `notified_at` so the next unread streak can send its single email. */
export async function markChatReadDb(relationship: string, side: ChatSide) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from("chat_reads").upsert(
    {
      relationship_id: relationship,
      side,
      last_read_at: new Date().toISOString(),
      notified_at: null,
    },
    { onConflict: "relationship_id,side" }
  );
  if (error) console.warn("[Lynk] markChatReadDb failed:", error.message);
}

/**
 * Removes a conversation wholesale. The one exception to insert-only, and not a
 * user-facing one: deleting an onboarding case takes its messages with it, the
 * same way it takes the prospect's documents (see deleteOnboardingCaseDb). The
 * activity_log entry written before the deletion stays — it is the only record
 * that survives, by design.
 *
 * Note for production: the policy block in the migration grants no DELETE, so
 * this path has to move to the service role on the server.
 */
export async function deleteChatForRelationshipDb(relationship: string) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from("chat_messages").delete().eq("relationship_id", relationship);
  if (error) console.warn("[Lynk] deleteChatForRelationshipDb failed:", error.message);
  const { error: readErr } = await supabase.from("chat_reads").delete().eq("relationship_id", relationship);
  if (readErr) console.warn("[Lynk] deleteChatForRelationshipDb (reads) failed:", readErr.message);
}

/**
 * `actor` defaults to the Procurement Manager in the schema, which is right for
 * everything the PM does — but wrong for actions the supplier takes (accepting
 * terms, uploading). Pass it explicitly in those cases so the audit trail names
 * the person who actually acted.
 */
export async function logActivity(
  entityName: string | null,
  action: string,
  detail?: string,
  actor?: string
) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from("activity_log").insert({
    entity_name: entityName,
    action,
    detail: detail ?? null,
    ...(actor ? { actor } : {}),
  });
  if (error) console.error("[Lynk] logActivity failed:", error.message);
}
