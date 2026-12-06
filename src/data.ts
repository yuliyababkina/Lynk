import type { Supplier, Ticket, SupplierDoc, Contract, DataGovernanceRequest, OnboardingCase, Catalogue, Principal, DirectoryCompany, CatalogueLineDiff, ChatMessage, User, SupplierAssociate, AssociateContact, AssociateService, PortalSupplierRelation, SupplierRelation, ActivityEntry, SupplierNote } from "./types";
import { PRINCIPAL_PROFILE, PROCUREMENT_MANAGER_ROLE, TENANT, TENANTS, URBAN_HABITAT_ID, NORDWOHN_ID } from "./lib/principal";
import { relationshipId } from "./lib/relationship";

/** The signed-in principal (tenant) for this session; Urban Habitat unless the landing page picked Nordwohn. */
export const PRINCIPAL_ID = TENANT.id;

/**
 * The Principal's procurement staff — who a task can be assigned to. Mirrors the
 * `users` rows in supabase/seed.sql and the 2026-11-19 migration, and is what the
 * app uses until that migration has been run. Fictional people. Everyone is on
 * initials except Leonie, who has an illustrated (not a real) photo so the
 * photo case shows in the prototype.
 */
export const USERS: User[] = [
  { id: "u-sabine-mueller", name: "Sabine Müller", email: "sabine.mueller@urbanhabitat-management.de", team: "Procurement North", avatarInitials: "SM" },
  { id: "u-jonas-becker", name: "Jonas Becker", email: "jonas.becker@urbanhabitat-management.de", team: "Procurement North", avatarInitials: "JB" },
  { id: "u-leonie-hartmann", name: "Leonie Hartmann", email: "leonie.hartmann@urbanhabitat-management.de", team: "Procurement North", avatarInitials: "LH", avatarUrl: "/avatars/leonie-hartmann.svg" },
  { id: "u-maximilian-schaefer", name: "Maximilian Schäfer-Oberhuber", email: "maximilian.schaefer@urbanhabitat-management.de", team: "Procurement North", avatarInitials: "MS" },
  { id: "u-katharina-wiedemann", name: "Katharina Wiedemann-Lechner", email: "katharina.wiedemann@urbanhabitat-management.de", team: "Procurement South", avatarInitials: "KW" },
  { id: "u-florian-brandstaetter", name: "Florian Brandstätter", email: "florian.brandstaetter@urbanhabitat-management.de", team: "Procurement South", avatarInitials: "FB" },
  { id: "u-aylin-demir", name: "Aylin Demir", email: "aylin.demir@urbanhabitat-management.de", team: "Procurement South", avatarInitials: "AD" },
  { id: "u-tobias-huber", name: "Tobias Huber", email: "tobias.huber@urbanhabitat-management.de", team: "Procurement South", avatarInitials: "TH" },
  // Nordwohn AG's procurement manager (second tenant, LYNK-114).
  { id: "u-jonas-keller", name: "Jonas Keller", email: "jonas.keller@nordwohn.de", team: "Einkauf Nordwohn", avatarInitials: "JK", principalId: NORDWOHN_ID },
];

/**
 * Seeded assignee per ticket id — the same mix supabase/seed.sql writes. Used
 * when `tickets.assignee_id` does not exist yet (migration not run), so the
 * filters show something realistic instead of every task being unassigned.
 * Ticket ids missing here are unassigned.
 */
export const SEED_TICKET_ASSIGNEES: Record<string, string> = {
  ticket_1: "u-sabine-mueller",
  // Sabine
  t3: "u-sabine-mueller", t4: "u-sabine-mueller", t6: "u-sabine-mueller", t8: "u-sabine-mueller",
  t13: "u-sabine-mueller", t16: "u-sabine-mueller", t19: "u-sabine-mueller", t22: "u-sabine-mueller",
  t26: "u-sabine-mueller", t30: "u-sabine-mueller",
  // Her team (Procurement North)
  t5: "u-jonas-becker", t15: "u-jonas-becker", t17: "u-jonas-becker", t27: "u-jonas-becker",
  t9: "u-leonie-hartmann", t20: "u-leonie-hartmann", t33: "u-leonie-hartmann",
  t24: "u-maximilian-schaefer",
  // The other team (Procurement South)
  t7: "u-katharina-wiedemann", t18: "u-katharina-wiedemann", t28: "u-katharina-wiedemann", t29: "u-katharina-wiedemann",
  t10: "u-florian-brandstaetter", t21: "u-florian-brandstaetter", t31: "u-florian-brandstaetter",
  t11: "u-aylin-demir", t23: "u-aylin-demir",
  t12: "u-tobias-huber", t32: "u-tobias-huber",
  // Unassigned: t14, t25, t34
};

// Urban Habitat is the Principal that runs this tenant — every supplier and
// prospect has a relationship with it, and Sabine always writes on its behalf
// (see src/lib/principal.ts). The rest are other Principals a supplier may also
// work with; they exist to make the portal look realistic, nothing acts on them.
export const PRINCIPALS: Principal[] = [
  { id: URBAN_HABITAT_ID, name: TENANTS[URBAN_HABITAT_ID].company, associatesCount: PRINCIPAL_PROFILE.regionalOffices.length },
  { id: "principal_wincasa", name: "Wincasa", associatesCount: 3 },
  { id: "principal_gch", name: "GCH", associatesCount: 2 },
  { id: "principal_at_immobilien", name: "AT Immobilien", associatesCount: 4 },
  // BauParts' second principal in the LYNK-114 example workbook.
  { id: NORDWOHN_ID, name: TENANTS[NORDWOHN_ID].company, associatesCount: 1 },
];

/* Supplier associates, relations and profile activity ----------------------
 * Static mirror of what supabase/seed.sql and the 2026-12-01 migration write,
 * for the no-Supabase fallback, Storybook and unit tests. The database is the
 * source of truth; keep these rows in step with the seed. */

const associate = (a: Partial<SupplierAssociate> & Pick<SupplierAssociate, "id" | "supplierId" | "isHq">): SupplierAssociate => ({
  branchName: null,
  legalName: null,
  legalForm: null,
  industry: null,
  vatId: null,
  taxNumber: null,
  registerNo: null,
  registerCourt: null,
  website: null,
  street: null,
  postcode: null,
  city: null,
  country: null,
  phone: null,
  email: null,
  correspondenceLanguage: null,
  onboardingStatus: null,
  contacts: null,
  bankAccounts: null,
  services: null,
  regions: null,
  ...a,
});

const contact = (c: Partial<AssociateContact> & Pick<AssociateContact, "name">): AssociateContact => ({
  function: null,
  area: null,
  phone: null,
  extension: null,
  mobile: null,
  email: null,
  primary: false,
  ...c,
});

const service = (
  marketplace: string,
  category: string,
  name: string,
  pricingType: string,
  price: number | null = null,
  unit: string | null = null
): AssociateService => ({ marketplace, category, service: name, pricingType, price, unit, available: true });

export const SUPPLIER_ASSOCIATES: SupplierAssociate[] = [
  associate({
    id: "supplier_martin_weber-hq",
    supplierId: "supplier_martin_weber",
    isHq: true,
    branchName: "Berlin",
    legalName: "EuroBau Components GmbH",
    legalForm: "GmbH",
    vatId: "DE 118 204 771",
    registerNo: "HRB 118204",
    website: "www.eurobau-components.de",
    street: "Industriestraße 42",
    postcode: "10115",
    city: "Berlin",
    country: "Germany",
    onboardingStatus: "Completed",
    contacts: [
      contact({ name: "Martin Weber", function: "Supplier Manager", email: "martin.weber@eurobau-components.de", primary: true }),
    ],
    bankAccounts: [
      { purpose: "Payout", holder: "EuroBau Components GmbH", iban: "DE89 3704 0044 0532 0130 00", bic: "COBADEHHXXX", bankName: "Commerzbank AG", validFrom: null, validUntil: null, approvalStatus: "Approved", approvals: 2, approvalsRequired: 2 },
    ],
  }),
  associate({
    id: "supplier_mehmet_yilmaz-hq",
    supplierId: "supplier_mehmet_yilmaz",
    isHq: true,
    branchName: "Cologne",
    legalName: "Yilmaz Elektrotechnik GmbH",
    legalForm: "GmbH",
    vatId: "DE 294 817 532",
    registerNo: "HRB 214839",
    website: "www.yilmaz-elektrotechnik.de",
    street: "Mülheimer Straße 62",
    postcode: "47057",
    city: "Duisburg",
    country: "Germany",
    onboardingStatus: "In progress",
    contacts: [],
    bankAccounts: [
      { purpose: "Payout", holder: "Yilmaz Elektrotechnik GmbH", iban: "DE89 3704 0044 0532 0130 00", bic: "COBADEFFXXX", bankName: "Commerzbank AG", validFrom: null, validUntil: null, approvalStatus: "Approved", approvals: 2, approvalsRequired: 2 },
    ],
  }),
  associate({
    id: "bauparts-hq",
    supplierId: "bauparts",
    isHq: true,
    branchName: "München",
    legalName: "BauParts GmbH",
    legalForm: "GmbH",
    industry: "Construction · Scaffolding",
    vatId: "DE289347821",
    taxNumber: "143/567/89012",
    registerNo: "HRB 187634",
    registerCourt: "Munich Local Court",
    website: "bauparts.de",
    street: "Industriestraße 44",
    postcode: "80807",
    city: "München",
    country: "Germany",
    phone: "+49 89 4521 3000",
    email: "info@bauparts.de",
    correspondenceLanguage: "German",
    onboardingStatus: "Completed",
    contacts: [
      contact({ name: "Laura Heinz", function: "Procurement Lead", area: "Orders & dispatch", phone: "+49 89 4521 3300", extension: "3300", mobile: "+49 171 452 1330", email: "laura.heinz@bauparts.de", primary: true }),
      contact({ name: "Klaus Bauer", function: "Finance Director", area: "Accounting", phone: "+49 89 4521 3310", extension: "3310", email: "k.bauer@bauparts-gmbh.de" }),
      contact({ name: "Michael Wolf", function: "Managing Director", area: "Management", phone: "+49 89 4521 3301", extension: "3301", mobile: "+49 171 452 1301", email: "m.wolf@bauparts.de" }),
      contact({ name: "Emergency hotline", function: "24/7 dispatch", area: "Emergency", phone: "+49 89 4521 3999", email: "notdienst@bauparts.de" }),
      contact({ name: "Sandra Kraus", function: "Contract Manager", area: "Contracts", phone: "+49 89 4521 3320", extension: "3320", email: "s.kraus@bauparts.de" }),
      contact({ name: "Jens Vogt", function: "Lawyer (external)", area: "Legal", phone: "+49 89 220 1180", email: "vogt@kanzlei-vogt.de" }),
    ],
    bankAccounts: [
      { purpose: "Payout", holder: "BauParts GmbH", iban: "DE44 7002 0270 0012 3130 00", bic: "HYVEDEMMXXX", bankName: "UniCredit Bank", validFrom: "2021-03-01", validUntil: "2026-11-30", approvalStatus: "Approved", approvals: 2, approvalsRequired: 2 },
      { purpose: "Payout", holder: "BauParts GmbH", iban: "DE21 7004 0041 0222 4410 00", bic: "COBADEFFXXX", bankName: "Commerzbank", validFrom: "2026-12-01", validUntil: null, approvalStatus: "Pending", approvals: 1, approvalsRequired: 2 },
      { purpose: "Direct debit", holder: "BauParts GmbH", iban: "DE44 7002 0270 0012 3130 00", bic: "HYVEDEMMXXX", bankName: "UniCredit Bank", validFrom: "2022-04-01", validUntil: null, approvalStatus: "Approved", approvals: 2, approvalsRequired: 2 },
    ],
    services: [
      service(PRINCIPAL_ID, "Construction", "Concrete formwork", "As per contract (SPA Bau Bayern 2026)"),
      service(PRINCIPAL_ID, "Construction", "Steel erection", "As per contract (SPA Bau Bayern 2026)"),
      service(PRINCIPAL_ID, "Site Safety", "Scaffold supply", "Hourly rate", 68, "per hour"),
      service(PRINCIPAL_ID, "Site Safety", "Safety barriers", "As per contract"),
      service("principal_nordwohn", "Site Safety", "Scaffold supply", "Hourly rate", 72, "per hour"),
    ],
    regions: [
      { country: "DE", state: "Bavaria", district: "Upper Bavaria", zipCodes: "80*, 81*, 82*, 85*" },
      { country: "DE", state: "Bavaria", district: "Lower Bavaria", zipCodes: "84*" },
    ],
  }),
  associate({
    id: "bauparts-augsburg",
    supplierId: "bauparts",
    isHq: false,
    branchName: "Augsburg",
    street: "Haunstetter Str. 112",
    postcode: "86161",
    city: "Augsburg",
    country: "Germany",
    phone: "+49 821 778 400",
    onboardingStatus: "Completed",
    contacts: [
      contact({ name: "Tim Öztürk", function: "Branch Manager", area: "Orders & dispatch", phone: "+49 821 778 400", extension: "401", mobile: "+49 171 778 4010", email: "t.oeztuerk@bauparts.de", primary: true }),
    ],
    services: [service(PRINCIPAL_ID, "Site Safety", "Scaffold supply", "Hourly rate", 68, "per hour")],
    regions: [{ country: "DE", state: "Bavaria", district: "Swabia", zipCodes: "86*, 87*, 89*" }],
  }),
  associate({
    id: "bauparts-stuttgart",
    supplierId: "bauparts",
    isHq: false,
    branchName: "Stuttgart",
    street: "Heilbronner Str. 340",
    postcode: "70469",
    city: "Stuttgart",
    country: "Germany",
    phone: "+49 711 900 220",
    email: "stuttgart@bauparts.de",
    onboardingStatus: "In progress",
    contacts: [
      contact({ name: "Aylin Schreiber", function: "Branch Manager", area: "Orders & dispatch", phone: "+49 711 900 220", extension: "221", email: "a.schreiber@bauparts.de", primary: true }),
    ],
    services: [{ ...service(PRINCIPAL_ID, "Construction", "Concrete formwork", "As per contract"), available: false }],
    regions: [{ country: "DE", state: "Baden-Württemberg", district: "Stuttgart", zipCodes: "70*, 71*, 73*" }],
  }),
];

const relation = (
  principalId: string,
  supplierId: string,
  stage: PortalSupplierRelation["stage"],
  pendingCount = 0,
  changesRequestedCount = 0,
  status: PortalSupplierRelation["status"] = "Approved",
  shared: Partial<Pick<PortalSupplierRelation, "statusUntil" | "statusReasonCategory" | "statusAutomatic" | "blockedCompanies">> = {}
): PortalSupplierRelation => ({
  id: relationshipId(principalId, supplierId),
  principalId,
  supplierId,
  stage,
  status,
  statusUntil: null,
  pendingCount,
  changesRequestedCount,
  statusReasonCategory: null,
  statusAutomatic: false,
  blockedCompanies: [],
  ...shared,
});

/** Supplier-visible relation columns only — the same allow-list the DB query uses. */
export const SUPPLIER_RELATIONS: PortalSupplierRelation[] = [
  relation(PRINCIPAL_ID, "supplier_martin_weber", "supplier", 1, 0),
  relation("principal_wincasa", "supplier_martin_weber", "supplier"),
  relation("principal_gch", "supplier_martin_weber", "supplier"),
  relation("principal_at_immobilien", "supplier_martin_weber", "prospect", 3, 0),
  relation(PRINCIPAL_ID, "supplier_mehmet_yilmaz", "prospect", 4, 1),
  relation("principal_wincasa", "supplier_mehmet_yilmaz", "prospect"),
  relation(PRINCIPAL_ID, "bauparts", "supplier", 0, 0, "Approved", {
    blockedCompanies: [{ name: "Urban Habitat Hotels GmbH", reasonCategory: "Quality issues" }],
  }),
  relation("principal_nordwohn", "bauparts", "supplier", 0, 0, "Inactive", {
    statusUntil: "2027-01-06",
    statusReasonCategory: "Company holidays",
  }),
  // Portal demo accounts ("Sign in as" on the landing page), mirroring the seed.
  relation(PRINCIPAL_ID, "steinbach", "supplier", 0, 0, "Blocked", { statusReasonCategory: "Quality issues" }),
  relation(PRINCIPAL_ID, "riedel", "supplier", 0, 0, "Blocked", { statusReasonCategory: "Missing document", statusAutomatic: true }),
  relation(PRINCIPAL_ID, "hoffmann", "supplier", 0, 0, "Inactive", { statusUntil: "2027-03-01", statusReasonCategory: "Company holidays" }),
  relation(PRINCIPAL_ID, "novak", "prospect"),
];

/**
 * BauParts' profile history, newest first. A function so the two recent
 * entries are relative to now ("Today, 09:14", "Yesterday"), the way the seed
 * writes them relative to the day it runs.
 */
export function supplierActivitySeed(now = new Date()): ActivityEntry[] {
  const at = (daysAgo: number, h: number, m: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const entry = (n: number, occurredAt: string, actor: string, action: string, detail: string | null, tone: ActivityEntry["tone"], kind: ActivityEntry["kind"]): ActivityEntry => ({
    id: `act-bauparts-${n}`,
    supplierId: "bauparts",
    occurredAt,
    actor,
    action,
    detail,
    tone,
    principalId: PRINCIPAL_ID,
    kind,
  });
  return [
    entry(1, at(0, 9, 14), "Laura Heinz", "IBAN change request submitted by supplier", "New payout account Commerzbank from 2026-12-01", "warning", "data"),
    entry(2, at(1, 15, 30), "Sabine Müller", "Manual compliance reminder sent", "Trade Licence", "warning", "document"),
    entry(9, "2026-09-14T09:00:00Z", "Lukas Hoffmann", "Supplier blocked for Urban Habitat Hotels GmbH", "Quality issues (ticket QM-2291)", "critical", "status"),
    entry(3, "2026-06-01T06:00:00Z", "System", "30-day auto-notification sent for ISO 9001", null, "warning", "document"),
    entry(4, "2026-05-15T06:00:00Z", "System", "Public Liability Insurance expired — supplier blocked", "Automatic block (missing document)", "critical", "status"),
    entry(5, "2026-03-10T10:20:00Z", "Laura Heinz", "Compliance resolved — insurance uploaded", "Automatic unblock", "success", "status"),
    entry(6, "2026-02-18T07:00:00Z", "System", "Compliance flag raised on Framework Contract", null, "warning", "document"),
    entry(7, "2026-01-03T07:00:00Z", "System", "Contract renewal reminder triggered", "FWK-2024-0047", "warning", "document"),
    entry(8, "2025-12-15T09:00:00Z", "Sabine Müller", "Profile last updated — annual review", null, "medium", "data"),
  ];
}

/* Chat ------------------------------------------------------------------- */

// Seed conversations, used when Supabase isn't configured and as the demo's
// starting point. Martin talks to four principals from one account and each
// thread is a separate relationship_id — that separation IS the demo of
// requirement 1, so every principal gets at least one message of its own.
const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();

const MARTIN_ID = "supplier_martin_weber";
const MARTIN_COMPANY = "EuroBau Components GmbH";
const MARTIN_PERSON = "Martin Weber";
const MARTIN_ROLE = "Supplier Manager";

export const CHAT_MESSAGES: ChatMessage[] = [
  /* Urban Habitat ↔ Martin — the live thread, with a document context link. */
  {
    id: "msg-uh-1",
    relationshipId: relationshipId(PRINCIPAL_ID, MARTIN_ID),
    authorSide: "principal",
    authorName: TENANTS[URBAN_HABITAT_ID].manager,
    authorCompany: TENANTS[URBAN_HABITAT_ID].company,
    authorRole: PROCUREMENT_MANAGER_ROLE,
    body: "Your Public Liability Insurance expired last week, so you're blocked from new work orders until a renewed certificate is on file.",
    context: {
      type: "document",
      id: `doc-${MARTIN_ID}-public-liability-insurance`,
      label: "Public Liability Insurance",
    },
    createdAt: hoursAgo(52),
  },
  {
    id: "msg-uh-2",
    relationshipId: relationshipId(PRINCIPAL_ID, MARTIN_ID),
    authorSide: "supplier",
    authorName: MARTIN_PERSON,
    authorCompany: MARTIN_COMPANY,
    authorRole: MARTIN_ROLE,
    body: "Thanks — our broker issues the new policy on Monday. I'll upload it the same day.",
    createdAt: hoursAgo(50),
  },
  {
    id: "msg-uh-3",
    relationshipId: relationshipId(PRINCIPAL_ID, MARTIN_ID),
    authorSide: "principal",
    authorName: TENANTS[URBAN_HABITAT_ID].manager,
    authorCompany: TENANTS[URBAN_HABITAT_ID].company,
    authorRole: PROCUREMENT_MANAGER_ROLE,
    body: "Perfect. One more thing — could you confirm the Berlin site contact is still correct?",
    createdAt: hoursAgo(6),
  },

  /* Wincasa ↔ Martin — a different principal, so a different conversation.
     If this ever shows up in the Urban Habitat thread, isolation is broken. */
  {
    id: "msg-wc-1",
    relationshipId: relationshipId("principal_wincasa", MARTIN_ID),
    authorSide: "principal",
    authorName: "Petra Ammann",
    authorCompany: "Wincasa",
    authorRole: "Category Buyer",
    body: "All your documents are confirmed for 2027. Nothing needed from your side.",
    createdAt: hoursAgo(168),
  },

  /* GCH ↔ Martin */
  {
    id: "msg-gch-1",
    relationshipId: relationshipId("principal_gch", MARTIN_ID),
    authorSide: "supplier",
    authorName: MARTIN_PERSON,
    authorCompany: MARTIN_COMPANY,
    authorRole: MARTIN_ROLE,
    body: "Sending over the updated rate card for the Munich region this week.",
    createdAt: hoursAgo(336),
  },

  /* AT Immobilien ↔ Martin — same company, still onboarding elsewhere. */
  {
    id: "msg-at-1",
    relationshipId: relationshipId("principal_at_immobilien", MARTIN_ID),
    authorSide: "principal",
    authorName: "Tobias Reiner",
    authorCompany: "AT Immobilien",
    authorRole: "Procurement Lead",
    body: "Welcome aboard — three documents are still outstanding before we can activate you.",
    createdAt: hoursAgo(72),
  },
];

export const SUPPLIERS: Supplier[] = [
  {
    id: "supplier_1",
    name: "Acme Corporation",
    stage: "supplier",
    woSystem: "Enable (Yarowa)",
    relationshipId: relationshipId(PRINCIPAL_ID, "supplier_1"),
    trade: "Manufacturing",
    region: "EU",
    compliance: "Fully Compliant",
    rating: 4.2,
    openTickets: 3,
    contacts: [
      { name: "John Smith", role: "Procurement Lead", email: "john@acme.com", phone: "+1-555-0100", primary: true },
    ],
    regionsServed: ["EU", "UK"],
    capabilities: ["Manufacturing", "Assembly"],
    vatId: "DE123456789",
    address: "123 Industrial St, Berlin",
    lastActive: "2 hours ago",
  },
  // ... rest of suppliers
];

export const TICKETS: Ticket[] = [
  {
    id: "ticket_1",
    title: "Insurance Certificate Expired",
    criticality: "critical",
    entityName: "EuroBau Components",
    entityType: "Supplier",
    ageLabel: "2 days",
    primaryAction: "Request Renewal",
    source: "compliance-monitoring",
    category: "Document compliance",
    status: "To do",
    assigneeId: "u-sabine-mueller",
  },
  // ... more tickets
];

export const DOCS: SupplierDoc[] = [
  {
    id: "doc_1",
    supplierId: "supplier_1",
    supplierName: "Acme Corporation",
    trade: "Manufacturing",
    documentName: "Certificate of Incorporation",
    documentCategory: "Legal",
    expiryDate: "2026-12-31",
    daysUntilExpiry: 534,
    status: "valid",
    history: [],
  },
  // ... more docs
];

export const CONTRACTS: Contract[] = [];
export const DATA_GOVERNANCE_REQUESTS: DataGovernanceRequest[] = [];
export const ONBOARDING_CASES: OnboardingCase[] = [];
export const CATALOGUES: Catalogue[] = [];

export const TRADES = [
  "Carpentry",
  "Drywall",
  "Electrical",
  "Heating & Plumbing",
  "Landscaping",
  "Renovation",
  "Roofing",
];

// Company typeahead used in the invite wizard. Matching a name here switches the
// flow: "on-lynk" → connection request (no email), "connected" → already yours.
// Any other typed name is treated as a brand-new company (email invite).
export const COMPANY_DIRECTORY: DirectoryCompany[] = [
  { name: "Arctis Build Systems", trade: "Roofing", city: "Munich", rating: 88, state: "on-lynk" },
  { name: "Brandt Electrical", trade: "Electrical", city: "Stuttgart", rating: 76, state: "on-lynk" },
  { name: "DeltaHaus Roofing GmbH", trade: "Roofing", city: "Munich", rating: 62, state: "connected" },
  { name: "Fixora Heating", trade: "Heating & Plumbing", city: "Berlin", state: "new" },
  { name: "Gipfelmontage Drywall", trade: "Drywall", city: "Munich", state: "new" },
];

export const CATALOGUE_REGIONS = ["Bavaria", "Baden-Württemberg", "NRW", "Hesse", "Berlin", "All Germany"];
export const CATALOGUE_TRADES = ["Painting", "Roofing", "Piping", "Electrical", "Sanitary"];

export const PARSED_LINES: CatalogueLineDiff[] = [
  { id: "np-1", service: "Interior wall painting", category: "Interior", unit: "m²", rate: 13.2, change: "unchanged" },
  { id: "np-2", service: "Ceiling painting", category: "Interior", unit: "m²", rate: 14.8, change: "unchanged" },
  { id: "np-3", service: "Facade painting", category: "Exterior", unit: "m²", rate: 24.5, change: "unchanged" },
  { id: "np-4", service: "Primer application", category: "Preparation", unit: "m²", rate: 6.9, change: "unchanged" },
  { id: "np-5", service: "Wallpaper removal", category: "Preparation", unit: "m²", rate: 9.4, change: "unchanged" },
  { id: "np-6", service: "Lacquer work, doors", category: "Detail work", unit: "piece", rate: 89.0, change: "unchanged" },
  { id: "np-7", service: "Scaffolding setup", category: "Site setup", unit: "day", rate: 250.0, change: "unchanged" },
  { id: "np-8", service: "Travel surcharge", category: "Surcharges", unit: "flat", rate: 48.0, change: "unchanged" },
  { id: "np-9", service: "Mold treatment", category: "Preparation", unit: "m²", rate: 18.5, change: "unchanged" },
  { id: "np-10", service: "Spray painting, radiators", category: "Detail work", unit: "piece", rate: 65.0, change: "unchanged" },
];

// Mock diff against the current active version (update flow preview).
export const DIFF_LINES: CatalogueLineDiff[] = [
  { id: "df-1", service: "Interior wall painting", category: "Interior", unit: "m²", rate: 13.2, change: "changed", previousRate: 12.5 },
  { id: "df-2", service: "Ceiling painting", category: "Interior", unit: "m²", rate: 14.0, change: "unchanged" },
  { id: "df-3", service: "Facade painting", category: "Exterior", unit: "m²", rate: 24.5, change: "changed", previousRate: 22.8 },
  { id: "df-4", service: "Primer application", category: "Preparation", unit: "m²", rate: 6.4, change: "unchanged" },
  { id: "df-5", service: "Wallpaper removal", category: "Preparation", unit: "m²", rate: 8.9, change: "unchanged" },
  { id: "df-6", service: "Lacquer work, doors", category: "Detail work", unit: "piece", rate: 89.0, change: "changed", previousRate: 85.0 },
  { id: "df-7", service: "Scaffolding setup", category: "Site setup", unit: "day", rate: 240.0, change: "removed" },
  { id: "df-8", service: "Travel surcharge", category: "Surcharges", unit: "flat", rate: 45.0, change: "unchanged" },
  { id: "df-9", service: "Mold treatment", category: "Preparation", unit: "m²", rate: 18.5, change: "added" },
  { id: "df-10", service: "Spray painting, radiators", category: "Detail work", unit: "piece", rate: 65.0, change: "added" },
];

/**
 * The full (principal-internal) relation, for the no-Supabase fallback. BauParts
 * carries the workbook's data; every other relation is its portal row with
 * nothing internal recorded.
 */
export function supplierRelationSeed(principalId: string, supplierId: string): SupplierRelation | null {
  const base = SUPPLIER_RELATIONS.find((r) => r.principalId === principalId && r.supplierId === supplierId);
  if (!base) return null;
  const empty: SupplierRelation = {
    ...base,
    statusReason: null,
    statusComment: null,
    statusChangedBy: null,
    statusChangedAt: null,
    role: null,
    businessPartnerNo: null,
    ownerUserId: null,
    segmentation: null,
    premium: false,
    internalNote: null,
    groupCompanies: [],
    idNo2: null,
    teamCode: null,
    erpSyncStatus: null,
    erpSyncedAt: null,
    sepaMandates: [],
    additionalFields: [],
  };
  if (supplierId !== "bauparts") return empty;
  if (principalId === PRINCIPAL_ID) {
    return {
      ...empty,
      role: "Creditor & debtor",
      businessPartnerNo: "4711-0045",
      ownerUserId: "u-sabine-mueller",
      segmentation: "A",
      premium: true,
      internalNote: "Preferred partner for scaffolding in Munich area. Framework renewal in negotiation.",
      idNo2: "300045",
      teamCode: "PB-01",
      erpSyncStatus: "synced",
      erpSyncedAt: "2026-11-12T07:14:00Z",
      sepaMandates: [{ company: "Urban Habitat Commercial GmbH", reference: "URB-C-000812", since: "2022-04-01", status: "Active (B2B)" }],
      additionalFields: [
        { label: "SAP search term 1 / 2", value: "BAUPARTS / MUC", maintainedBy: "Principal" },
        { label: "KYC compliance check", value: "Passed 10 Mar 2026", maintainedBy: "Principal (compliance team)" },
      ],
      groupCompanies: [
        { name: "Urban Habitat Residential GmbH", erpSystem: "SAP S/4HANA Residential", role: "Creditor", creditorNo: "300045", debtorNo: null, status: "Active", statusReason: null, statusReasonCategory: null, since: "2021-03-01" },
        { name: "Urban Habitat Commercial GmbH", erpSystem: "SAP S/4HANA Commercial", role: "Creditor & debtor", creditorNo: "310077", debtorNo: "100812", status: "Active", statusReason: null, statusReasonCategory: null, since: "2022-04-01" },
        { name: "Urban Habitat Hotels GmbH", erpSystem: "SAP S/4HANA Commercial", role: "Creditor", creditorNo: "310078", debtorNo: null, status: "Blocked", statusReason: "Quality issues (ticket QM-2291)", statusReasonCategory: "Quality issues", since: "2026-09-14" },
      ],
    };
  }
  return {
    ...empty,
    statusReason: "Company holidays",
    statusUntil: "2027-01-06",
    statusChangedBy: "Jonas Keller",
    statusChangedAt: "2026-11-02T08:00:00Z",
    role: "Creditor",
    businessPartnerNo: "NW-88213",
    segmentation: "B",
    internalNote: "Only scaffolding orders.",
    erpSyncStatus: "not-connected",
    additionalFields: [{ label: "Framework category", value: "B - regional", maintainedBy: "Principal" }],
    groupCompanies: [
      { name: "Nordwohn AG", erpSystem: "SAP S/4HANA", role: "Creditor", creditorNo: "NW-88213", debtorNo: null, status: "Inactive", statusReason: "Company holidays until 2027-01-06", statusReasonCategory: null, since: "2026-12-21" },
    ],
  };
}

/** Internal notes for the no-Supabase fallback; mirrors 2026-12-03_supplier_notes.sql. */
const SUPPLIER_NOTES: SupplierNote[] = [
  {
    id: "note-bauparts-uh-1",
    relationId: "rel:principal_urban_habitat:bauparts",
    authorUserId: "u-sabine-mueller",
    authorName: "Sabine Müller",
    body: "Preferred partner for scaffolding in the Munich area. Framework renewal in negotiation.",
    pinned: true,
    attachments: [],
    createdAt: "2026-10-15T08:00:00Z",
    updatedAt: "2026-10-15T08:00:00Z",
  },
  {
    id: "note-bauparts-uh-2",
    relationId: "rel:principal_urban_habitat:bauparts",
    authorUserId: null,
    authorName: "Lukas Hoffmann",
    body: "Duplicate business partner 4711-0091 was merged with this record.",
    pinned: false,
    attachments: [],
    createdAt: "2026-09-12T12:30:00Z",
    updatedAt: "2026-09-12T12:30:00Z",
  },
  {
    id: "note-bauparts-nw-1",
    relationId: "rel:principal_nordwohn:bauparts",
    authorUserId: null,
    authorName: "Jonas Keller",
    body: "Only scaffolding orders.",
    pinned: true,
    attachments: [],
    createdAt: "2026-11-02T08:15:00Z",
    updatedAt: "2026-11-02T08:15:00Z",
  },
  {
    id: "note-bauparts-uh-audit",
    relationId: "rel:principal_urban_habitat:bauparts",
    authorUserId: "u-sabine-mueller",
    authorName: "Sabine Müller",
    body: "Q2 audit done on site in München. Report attached.",
    pinned: false,
    attachments: [{ name: "Audit_Q2-2026.pdf", fileUrl: "/samples/sample-document.pdf" }],
    createdAt: "2026-06-30T14:00:00Z",
    updatedAt: "2026-06-30T14:00:00Z",
  },
];

export const supplierNotesSeed = (relationId: string): SupplierNote[] =>
  SUPPLIER_NOTES.filter((n) => n.relationId === relationId);
