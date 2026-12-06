/**
 * The Principal running this Lynk tenant — the company whose procurement team
 * invites and qualifies suppliers, and the person signing those invitations.
 *
 * Kept in one place so the onboarding screens and the invitation email always
 * name the same company; these used to be hard-coded separately and drifted.
 * Fictional data for the prototype.
 *
 * Two tenants share the demo database (LYNK-114): Urban Habitat, the default,
 * and Nordwohn AG, BauParts' second principal. The landing page picks one for
 * the session and reloads, so every constant below is fixed for the page's
 * lifetime and the screens keep importing plain constants.
 */
export interface Tenant {
  id: string;
  company: string;
  short: string;
  manager: string;
  /** The manager's row in `users`. The app has no login, so this IS the current user. */
  managerId: string;
  email: string;
  /** Document types this principal requires from its suppliers. Null: the standard list. */
  requiredDocuments: string[] | null;
}

export const URBAN_HABITAT_ID = "principal_urban_habitat";
export const NORDWOHN_ID = "principal_nordwohn";

export const TENANTS: Record<string, Tenant> = {
  [URBAN_HABITAT_ID]: {
    id: URBAN_HABITAT_ID,
    company: "Urban Habitat Management GmbH",
    short: "Urban Habitat",
    manager: "Sabine Müller",
    managerId: "u-sabine-mueller",
    email: "procurement@urbanhabitat-management.de",
    requiredDocuments: null,
  },
  [NORDWOHN_ID]: {
    id: NORDWOHN_ID,
    company: "Nordwohn AG",
    short: "Nordwohn",
    manager: "Jonas Keller",
    managerId: "u-jonas-keller",
    email: "einkauf@nordwohn.de",
    requiredDocuments: ["Tariff compliance declaration", "Public Liability Insurance"],
  },
};

/** Session key the landing page writes before it reloads into the other tenant. */
export const TENANT_STORAGE_KEY = "lynk.principal";

function readTenant(): Tenant {
  try {
    const id = globalThis.sessionStorage?.getItem(TENANT_STORAGE_KEY);
    if (id && TENANTS[id]) return TENANTS[id];
  } catch {
    // Storage blocked (private window, tests): the default tenant.
  }
  return TENANTS[URBAN_HABITAT_ID];
}

export const TENANT: Tenant = readTenant();

/** Where the landing page was going when it reloaded into another tenant. */
const PENDING_KEY = "lynk.pending";

export interface PendingEntry {
  role: string;
  /** Supplier portal account ("Sign in as"). */
  accountId?: string;
}

/**
 * Switches the session to another tenant and reloads, remembering where the
 * user was heading. Returns false when no switch is needed (or storage is
 * blocked), so the caller just carries on.
 */
export function switchTenant(tenantId: string, pending: PendingEntry): boolean {
  if (tenantId === TENANT.id || !TENANTS[tenantId]) return false;
  try {
    sessionStorage.setItem(TENANT_STORAGE_KEY, tenantId);
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * Reads the entry a tenant switch left behind, without clearing it: React may
 * run a state initializer twice in development, and both runs must see it.
 * Call clearPendingEntry() once it has been used.
 */
export function readPendingEntry(): PendingEntry | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingEntry;
    return typeof parsed?.role === "string" ? parsed : null;
  } catch {
    return null;
  }
}

export function clearPendingEntry() {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // Nothing to clear.
  }
}

export const PRINCIPAL_COMPANY = TENANT.company;
/** Compact form for chips, badges and activity rows where the legal name is too long. */
export const PRINCIPAL_SHORT = TENANT.short;
export const PROCUREMENT_MANAGER = TENANT.manager;
/** Her row in the `users` table. The app has no login, so this IS the current
 * user; components read it as `currentUser` from the data context. */
export const PROCUREMENT_MANAGER_ID = TENANT.managerId;
export const PROCUREMENT_MANAGER_ROLE = "Procurement Manager";
export const PROCUREMENT_EMAIL = TENANT.email;

/**
 * Contracts the Principal sends a prospect once procurement has approved all of
 * their data and documents. The prospect reviews and signs the main agreement
 * plus the pricing catalogues; signing them all activates them as a supplier.
 */
export interface PrincipalContract {
  id: string;
  name: string;
  kind: "contract" | "catalogue";
  summary: string;
  /** Version / validity line shown under the name. */
  meta: string;
}

/**
 * Contract templates the Procurement Manager can send to an approved prospect.
 * Template management itself is out of scope — this is the finite pick list.
 */
export const CONTRACT_TEMPLATES = [
  "Master Supply Agreement (v3.2)",
  "Framework Agreement — Services (v2.1)",
  "Framework Agreement — Goods (v2.1)",
] as const;

export const PRINCIPAL_CONTRACTS: PrincipalContract[] = [
  {
    id: "msa",
    name: "Master Supply Agreement",
    kind: "contract",
    summary: `The framework governing your supply relationship with ${PRINCIPAL_COMPANY} — scope, liability, payment terms and SLAs.`,
    meta: "v3.2 · Effective on signature",
  },
  {
    id: "cat-painting",
    name: "Painting Services — Price List 2027",
    kind: "catalogue",
    summary: "Agreed rates for painting works across all contracted regions for the 2027 period.",
    meta: "2027 · 42 line items",
  },
  {
    id: "cat-renovation",
    name: "Renovation Services — Price List 2027",
    kind: "catalogue",
    summary: "Agreed rates for renovation and drywall works, including call-out and materials handling.",
    meta: "2027 · 28 line items",
  },
];

/** Full company profile, for screens that show the Principal's own details. */
export const PRINCIPAL_PROFILE = {
  name: PRINCIPAL_COMPANY,
  industry: "Property & Facility Management",
  legalForm: "GmbH",
  headOffice: "Frankfurt am Main, Germany",
  regionalOffices: ["Berlin", "Hamburg", "Munich", "Cologne"],
  website: "www.urbanhabitat-management.de",
  // Invented, plausible-looking identifiers — replace if the fiction needs
  // specific numbers.
  commercialRegister: "HRB 87421 (Frankfurt am Main)",
  vatId: "DE 812 447 903",
} as const;
