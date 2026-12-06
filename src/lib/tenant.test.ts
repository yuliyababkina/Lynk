import { describe, expect, it } from "vitest";
import { belongsToTenant, scopeToTenant } from "./db";
import { NORDWOHN_ID, TENANT, TENANTS, URBAN_HABITAT_ID } from "./principal";
import { missingRequiredDocs } from "./supplier-profile";
import type { LynkDataset } from "./db";

const UH = URBAN_HABITAT_ID;
const NW = NORDWOHN_ID;

describe("tenants", () => {
  it("defaults to Urban Habitat without a stored choice", () => {
    expect(TENANT.id).toBe(UH);
  });
  it("Nordwohn signs in as Jonas Keller", () => {
    expect(TENANTS[NW].managerId).toBe("u-jonas-keller");
  });
});

describe("belongsToTenant", () => {
  it("counts rows without a principal as Urban Habitat", () => {
    expect(belongsToTenant({}, UH)).toBe(true);
    expect(belongsToTenant({}, NW)).toBe(false);
    expect(belongsToTenant({ principalId: NW }, NW)).toBe(true);
    expect(belongsToTenant({ principalId: NW }, UH)).toBe(false);
  });
});

describe("scopeToTenant", () => {
  const data = {
    tickets: [{ id: "t1" }, { id: "t-nw-1", principalId: NW }],
    docs: [{ id: "doc-002" }, { id: "doc-bauparts-nw-tariff", principalId: NW }],
    contracts: [{ id: "c1" }, { id: "c-nw-1", principalId: NW }],
    users: [{ id: "u-sabine-mueller" }, { id: "u-jonas-keller", principalId: NW }],
    suppliers: [{ id: "bauparts" }],
    relations: [{ id: "rel:principal_urban_habitat:bauparts" }, { id: "rel:principal_nordwohn:bauparts" }],
  } as unknown as LynkDataset;

  it("gives Nordwohn only its own tasks, documents, contracts and people", () => {
    const nw = scopeToTenant(data, NW);
    expect(nw.tickets.map((x) => x.id)).toEqual(["t-nw-1"]);
    expect(nw.docs.map((x) => x.id)).toEqual(["doc-bauparts-nw-tariff"]);
    expect(nw.contracts.map((x) => x.id)).toEqual(["c-nw-1"]);
    expect(nw.users.map((x) => x.id)).toEqual(["u-jonas-keller"]);
  });
  it("keeps Urban Habitat's view as it was", () => {
    const uh = scopeToTenant(data, UH);
    expect(uh.docs.map((x) => x.id)).toEqual(["doc-002"]);
    expect(uh.users.map((x) => x.id)).toEqual(["u-sabine-mueller"]);
  });
  it("leaves shared data whole", () => {
    expect(scopeToTenant(data, NW).suppliers).toHaveLength(1);
    expect(scopeToTenant(data, NW).relations).toHaveLength(2);
  });
});

describe("required documents per principal", () => {
  it("Nordwohn requires the tariff declaration and liability insurance", () => {
    const required = TENANTS[NW].requiredDocuments!;
    expect(missingRequiredDocs([{ documentName: "Tariff compliance declaration" }], required)).toEqual(["Public Liability Insurance"]);
  });
});
