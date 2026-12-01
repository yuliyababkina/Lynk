import { describe, expect, it } from "vitest";
import {
  applyCompanyDetails,
  blankHqAssociate,
  companyDetailsFromAssociate,
  parseAddress,
  resolveCompanyDetails,
  reviewedCompany,
  supplierSyncFromCompany,
} from "./company-details";
import { activityDateLabel } from "./date-phrases";
import { SUPPLIER_ASSOCIATES } from "../data";
import type { Supplier } from "../types";

const martinHq = SUPPLIER_ASSOCIATES.find((a) => a.id === "supplier_martin_weber-hq")!;
const mehmetHq = SUPPLIER_ASSOCIATES.find((a) => a.id === "supplier_mehmet_yilmaz-hq")!;
const baupartsHq = SUPPLIER_ASSOCIATES.find((a) => a.id === "bauparts-hq")!;

const supplier = (over: Partial<Supplier> = {}): Supplier => ({
  id: "bauparts",
  name: "BauParts GmbH",
  stage: "supplier",
  woSystem: "Unknown",
  relationshipId: "rel:principal_urban_habitat:bauparts",
  trade: "Construction",
  region: "Bavaria",
  compliance: "Pending Review",
  rating: 74,
  openTickets: 4,
  contacts: [{ name: "Laura Heinz", role: "Procurement Lead", email: "laura.heinz@bauparts.de", phone: "+49 89 4521 3300", primary: true }],
  regionsServed: [],
  capabilities: [],
  vatId: "DE289347821",
  address: "Industriestraße 44, 80807 München",
  lastActive: "2 days ago",
  ...over,
});

describe("companyDetailsFromAssociate", () => {
  it("reads Martin's portal Company Details exactly as the old mock had them", () => {
    expect(companyDetailsFromAssociate(martinHq)).toEqual({
      legalName: "EuroBau Components GmbH",
      vatId: "DE 118 204 771",
      registrationNo: "HRB 118204",
      website: "www.eurobau-components.de",
      associate: "Berlin",
      address: { street: "Industriestraße 42", city: "Berlin", postcode: "10115", country: "Germany" },
      payment: { iban: "DE89 3704 0044 0532 0130 00", bankName: "Commerzbank AG", bic: "COBADEHHXXX" },
      contact: { name: "Martin Weber", email: "martin.weber@eurobau-components.de", phone: "" },
    });
  });

  it("leaves Mehmet's contact blank, so his '3 required fields missing' item is true", () => {
    expect(companyDetailsFromAssociate(mehmetHq).contact).toEqual({ name: "", email: "", phone: "" });
  });

  it("uses the payout account, not the direct-debit one", () => {
    expect(companyDetailsFromAssociate(baupartsHq).payment.bankName).toBe("UniCredit Bank");
  });
});

describe("applyCompanyDetails", () => {
  it("round-trips without changing the row", () => {
    expect(applyCompanyDetails(baupartsHq, companyDetailsFromAssociate(baupartsHq))).toEqual(baupartsHq);
  });

  it("edits only the primary contact and keeps the others", () => {
    const company = companyDetailsFromAssociate(baupartsHq);
    const next = applyCompanyDetails(baupartsHq, { ...company, contact: { ...company.contact, phone: "+49 89 1" } });
    expect(next.contacts).toHaveLength(6);
    expect(next.contacts?.[0]).toMatchObject({ name: "Laura Heinz", phone: "+49 89 1", area: "Orders & dispatch" });
    expect(next.contacts?.slice(1)).toEqual(baupartsHq.contacts?.slice(1));
  });

  it("adds a primary contact to a head office that has none", () => {
    const company = companyDetailsFromAssociate(mehmetHq);
    const next = applyCompanyDetails(mehmetHq, { ...company, contact: { name: "Mehmet Yilmaz", email: "m@y.de", phone: "" } });
    expect(next.contacts).toEqual([
      { name: "Mehmet Yilmaz", function: null, area: null, phone: null, extension: null, mobile: null, email: "m@y.de", primary: true },
    ]);
  });

  it("fills a blank head office for a prospect invited after the migration", () => {
    const company = resolveCompanyDetails(undefined, supplier({ id: "new", contacts: [] }));
    const next = applyCompanyDetails(blankHqAssociate("new"), company);
    expect(next).toMatchObject({ id: "new-hq", isHq: true, legalName: "BauParts GmbH", street: "Industriestraße 44", postcode: "80807", city: "München" });
  });
});

describe("supplierSyncFromCompany", () => {
  it("keeps the old supplier columns in step with the head office", () => {
    const company = companyDetailsFromAssociate(baupartsHq);
    const sync = supplierSyncFromCompany(supplier(), { ...company, address: { ...company.address, street: "Neue Str. 1" } });
    expect(sync.name).toBe("BauParts GmbH");
    expect(sync.address).toBe("Neue Str. 1, 80807 München, Germany");
    expect(sync.contacts[0]).toMatchObject({ name: "Laura Heinz", role: "Procurement Lead" });
  });
});

describe("parseAddress", () => {
  it("splits both stored formats", () => {
    expect(parseAddress("Industriestraße 44, 80807 München")).toEqual({ street: "Industriestraße 44", postcode: "80807", city: "München", country: "Germany" });
    expect(parseAddress("Industriestraße 48, 40231 Düsseldorf, Germany").city).toBe("Düsseldorf");
    expect(parseAddress(undefined)).toEqual({ street: "", postcode: "", city: "", country: "" });
  });
});

describe("reviewedCompany", () => {
  it("prefers the head office and falls back to the supplier columns", () => {
    const edited = { ...baupartsHq, street: "Neue Str. 1" };
    expect(reviewedCompany(supplier(), edited).address).toBe("Neue Str. 1, 80807 München, Germany");
    expect(reviewedCompany(supplier(), undefined).address).toBe("Industriestraße 44, 80807 München");
  });
});

describe("activityDateLabel", () => {
  const t = (s: string, v?: Record<string, string | number>) => s.replace("{time}", String(v?.time ?? ""));
  const now = new Date(2026, 11, 1, 12, 0);
  it("reads like the old hard-coded history", () => {
    expect(activityDateLabel(new Date(2026, 11, 1, 9, 14).toISOString(), t, now)).toBe("Today, 09:14");
    expect(activityDateLabel(new Date(2026, 10, 30, 15, 30).toISOString(), t, now)).toBe("Yesterday");
    expect(activityDateLabel(new Date(2026, 5, 1, 8, 0).toISOString(), t, now)).toBe("1 Jun 2026");
    expect(activityDateLabel(new Date(2025, 11, 15, 10, 0).toISOString(), t, now)).toBe("15 Dec 2025");
  });
});
