import { describe, expect, it } from "vitest";
import {
  PORTAL_RELATION_COLUMNS,
  mapAssociate,
  mapPortalRelation,
  mapSupplierActivity,
  relationshipId,
  type PortalSupplierRelationRow,
  type SupplierAssociateRow,
} from "./db";
import { SUPPLIER_ASSOCIATES, SUPPLIER_RELATIONS, supplierActivitySeed } from "../data";

const INTERNAL_RELATION_COLUMNS = [
  "status_reason",
  "owner_user_id",
  "internal_note",
  "group_companies",
  "business_partner_no",
];

const branchRow: SupplierAssociateRow = {
  id: "bauparts-augsburg",
  supplier_id: "bauparts",
  is_hq: false,
  branch_name: "Augsburg",
  legal_name: null,
  legal_form: null,
  industry: null,
  vat_id: null,
  tax_number: null,
  register_no: null,
  register_court: null,
  website: null,
  street: "Haunstetter Str. 112",
  postcode: "86161",
  city: "Augsburg",
  country: "Germany",
  phone: "+49 821 778 400",
  email: null,
  correspondence_language: null,
  onboarding_status: "Completed",
  contacts: [{ name: "Tim Öztürk", function: "Branch Manager", extension: "401", primary: true }],
  bank_accounts: null,
};

describe("mapAssociate", () => {
  it("maps snake_case columns and jsonb items onto the app shape", () => {
    const a = mapAssociate({
      ...branchRow,
      bank_accounts: [{ purpose: "Payout", holder: "BauParts GmbH", iban: "DE44", bank_name: "UniCredit", valid_from: "2021-03-01", approval_status: "Approved" }],
    });
    expect(a.supplierId).toBe("bauparts");
    expect(a.branchName).toBe("Augsburg");
    expect(a.contacts?.[0]).toEqual({
      name: "Tim Öztürk",
      function: "Branch Manager",
      area: null,
      phone: null,
      extension: "401",
      mobile: null,
      email: null,
      primary: true,
    });
    expect(a.bankAccounts?.[0]).toMatchObject({ bankName: "UniCredit", validFrom: "2021-03-01", validUntil: null, approvalStatus: "Approved" });
  });

  it("keeps a branch's nulls as null — inherited from the HQ, not empty", () => {
    const a = mapAssociate(branchRow);
    expect(a.legalName).toBeNull();
    expect(a.vatId).toBeNull();
    expect(a.bankAccounts).toBeNull();
  });
});

describe("supplier relations in the portal", () => {
  it("never selects a principal-internal column", () => {
    const selected = PORTAL_RELATION_COLUMNS.split(",").map((c) => c.trim());
    for (const column of INTERNAL_RELATION_COLUMNS) expect(selected).not.toContain(column);
  });

  it("drops internal fields even if a row carried them", () => {
    const row = {
      id: relationshipId("principal_urban_habitat", "bauparts"),
      principal_id: "principal_urban_habitat",
      supplier_id: "bauparts",
      stage: "supplier",
      status: "Approved",
      pending_count: null,
      changes_requested_count: 2,
      internal_note: "Preferred partner",
      owner_user_id: "u-sabine-mueller",
    } as PortalSupplierRelationRow;
    const r = mapPortalRelation(row);
    expect(Object.keys(r).sort()).toEqual(
      [
        "blockedCompanies",
        "changesRequestedCount",
        "id",
        "pendingCount",
        "principalId",
        "stage",
        "status",
        "statusAutomatic",
        "statusReasonCategory",
        "statusUntil",
        "supplierId",
      ]
    );
    expect(r.pendingCount).toBe(0);
  });

  it("keys every relation by relationshipId()", () => {
    for (const r of SUPPLIER_RELATIONS) expect(r.id).toBe(relationshipId(r.principalId, r.supplierId));
  });
});

describe("static mirror", () => {
  it("has exactly one head office per supplier", () => {
    const hqs = SUPPLIER_ASSOCIATES.filter((a) => a.isHq).map((a) => a.supplierId);
    expect(new Set(hqs).size).toBe(hqs.length);
    for (const id of new Set(SUPPLIER_ASSOCIATES.map((a) => a.supplierId))) expect(hqs).toContain(id);
  });

  it("puts BauParts' activity newest first", () => {
    const entries = supplierActivitySeed(new Date("2026-12-01T12:00:00Z"));
    const times = entries.map((e) => Date.parse(e.occurredAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });
});

describe("mapSupplierActivity", () => {
  it("stringifies the bigint id and defaults a missing tone to low", () => {
    const e = mapSupplierActivity({
      id: 42,
      supplier_id: "bauparts",
      occurred_at: "2026-06-01T06:00:00Z",
      actor: "System",
      action: "30-day auto-notification sent for ISO 9001",
      detail: null,
      tone: null,
    });
    expect(e.id).toBe("42");
    expect(e.tone).toBe("low");
  });
});
