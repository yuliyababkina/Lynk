import type { BankAccount, Contact, Supplier, SupplierAssociate } from "@/types";

/**
 * The supplier's company profile as the portal and the onboarding wizard show
 * it: one flat record. The data itself lives on the head-office associate
 * (`supplier_associates` with is_hq); these functions translate between the two
 * so every role reads and writes the same row.
 */
export interface CompanyDetails {
  legalName: string;
  vatId: string;
  registrationNo: string;
  website: string;
  /** The head office's branch name ("Associate: Berlin"). */
  associate: string;
  address: { street: string; city: string; postcode: string; country: string };
  payment: { iban: string; bankName: string; bic: string };
  /** Primary contact — the non-sensitive half of the profile, editable in place. */
  contact: { name: string; email: string; phone: string };
}

export const hqAssociateId = (supplierId: string) => `${supplierId}-hq`;

/** The account money is paid into: the first payout account, else the first one. */
function payoutAccount(accounts: BankAccount[] | null | undefined): BankAccount | undefined {
  return accounts?.find((b) => b.purpose === "Payout") ?? accounts?.[0];
}

export function companyDetailsFromAssociate(hq: SupplierAssociate): CompanyDetails {
  const bank = payoutAccount(hq.bankAccounts);
  const contact = hq.contacts?.find((c) => c.primary) ?? hq.contacts?.[0];
  return {
    legalName: hq.legalName ?? "",
    vatId: hq.vatId ?? "",
    registrationNo: hq.registerNo ?? "",
    website: hq.website ?? "",
    associate: hq.branchName ?? "",
    address: {
      street: hq.street ?? "",
      city: hq.city ?? "",
      postcode: hq.postcode ?? "",
      country: hq.country ?? "",
    },
    payment: { iban: bank?.iban ?? "", bankName: bank?.bankName ?? "", bic: bank?.bic ?? "" },
    contact: { name: contact?.name ?? "", email: contact?.email ?? "", phone: contact?.phone ?? "" },
  };
}

/** "Street 1, 12345 City" or "Street 1, 12345 City, Country" → parts. */
export function parseAddress(address: string | undefined): CompanyDetails["address"] {
  const [street = "", rest = "", country = ""] = (address ?? "").split(",").map((p) => p.trim());
  const match = rest.match(/^(\d{4,5})\s*(.*)$/);
  return {
    street,
    postcode: match?.[1] ?? "",
    city: match ? match[2] : rest,
    country: country || (address ? "Germany" : ""),
  };
}

/** The single-line address the old `suppliers.address` column holds. */
export function composeAddress({ street, postcode, city, country }: CompanyDetails["address"]): string {
  return `${street}, ${postcode} ${city}, ${country}`;
}

/**
 * For a supplier without a head-office row yet (a prospect invited after the
 * associates migration): the same record, read from the old suppliers columns.
 */
export function companyDetailsFromSupplier(supplier: Supplier): CompanyDetails {
  const contact = supplier.contacts.find((c) => c.primary) ?? supplier.contacts[0];
  return {
    legalName: supplier.name,
    vatId: supplier.vatId ?? "",
    registrationNo: "",
    website: "",
    associate: "",
    address: parseAddress(supplier.address),
    payment: { iban: supplier.iban ?? "", bankName: "", bic: "" },
    contact: { name: contact?.name ?? "", email: contact?.email ?? "", phone: contact?.phone ?? "" },
  };
}

export const EMPTY_COMPANY: CompanyDetails = {
  legalName: "",
  vatId: "",
  registrationNo: "",
  website: "",
  associate: "",
  address: { street: "", city: "", postcode: "", country: "" },
  payment: { iban: "", bankName: "", bic: "" },
  contact: { name: "", email: "", phone: "" },
};

/** Head office if there is one, else the old supplier columns, else blank. */
export function resolveCompanyDetails(hq: SupplierAssociate | undefined, supplier: Supplier | undefined): CompanyDetails {
  if (hq) return companyDetailsFromAssociate(hq);
  if (supplier) return companyDetailsFromSupplier(supplier);
  return EMPTY_COMPANY;
}

const orNull = (v: string) => (v.trim() === "" ? null : v.trim());

/** A head office with nothing on it yet, for a supplier that has none. */
export function blankHqAssociate(supplierId: string): SupplierAssociate {
  return {
    id: hqAssociateId(supplierId),
    supplierId,
    isHq: true,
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
    contacts: [],
    bankAccounts: [],
    services: [],
    regions: [],
  };
}

/**
 * Writes an edited profile back onto the head office. Only the fields the flat
 * record carries change; everything else on the row (industry, tax number,
 * other contacts, other bank accounts) is kept.
 */
export function applyCompanyDetails(hq: SupplierAssociate, company: CompanyDetails): SupplierAssociate {
  const contacts = [...(hq.contacts ?? [])];
  const primaryIndex = contacts.findIndex((c) => c.primary);
  const at = primaryIndex >= 0 ? primaryIndex : contacts.length > 0 ? 0 : -1;
  const { name, email, phone } = company.contact;
  if (at >= 0) {
    contacts[at] = { ...contacts[at], name: name.trim(), email: orNull(email), phone: orNull(phone) };
  } else if (name.trim() || email.trim() || phone.trim()) {
    contacts.push({
      name: name.trim(),
      function: null,
      area: null,
      phone: orNull(phone),
      extension: null,
      mobile: null,
      email: orNull(email),
      primary: true,
    });
  }

  const accounts = [...(hq.bankAccounts ?? [])];
  const payout = payoutAccount(accounts);
  const { iban, bankName, bic } = company.payment;
  if (payout) {
    accounts[accounts.indexOf(payout)] = { ...payout, iban: iban.trim(), bankName: orNull(bankName), bic: orNull(bic) };
  } else if (iban.trim()) {
    accounts.push({
      purpose: "Payout",
      holder: company.legalName.trim(),
      iban: iban.trim(),
      bic: orNull(bic),
      bankName: orNull(bankName),
      validFrom: null,
      validUntil: null,
      approvalStatus: "Approved",
      approvals: null,
      approvalsRequired: null,
    });
  }

  return {
    ...hq,
    legalName: orNull(company.legalName),
    vatId: orNull(company.vatId),
    registerNo: orNull(company.registrationNo),
    website: orNull(company.website),
    street: orNull(company.address.street),
    postcode: orNull(company.address.postcode),
    city: orNull(company.address.city),
    country: orNull(company.address.country),
    contacts,
    bankAccounts: accounts,
  };
}

/** The old `suppliers` columns other screens still read, kept in step with the head office. */
export type SupplierSync = Pick<Supplier, "name" | "vatId" | "address" | "iban" | "contacts">;

export function supplierSyncFromCompany(supplier: Supplier | undefined, company: CompanyDetails): SupplierSync {
  const contacts: Contact[] = [...(supplier?.contacts ?? [])];
  const { name, email, phone } = company.contact;
  const primaryIndex = contacts.findIndex((c) => c.primary);
  const at = primaryIndex >= 0 ? primaryIndex : contacts.length > 0 ? 0 : -1;
  if (at >= 0) contacts[at] = { ...contacts[at], name: name.trim(), email: email.trim(), phone: phone.trim() };
  else if (name.trim() || email.trim() || phone.trim())
    contacts.push({ name: name.trim(), role: "Contact", email: email.trim(), phone: phone.trim(), primary: true });

  const hasAddress = Object.values(company.address).some((v) => v.trim() !== "");
  return {
    name: company.legalName.trim() || supplier?.name || "",
    vatId: company.vatId.trim() || undefined,
    address: hasAddress ? composeAddress(company.address) : supplier?.address,
    iban: company.payment.iban.trim() || supplier?.iban,
    contacts,
  };
}

/** "Street 1, 12345 City, Country" from the head office, or undefined when it has no address. */
export function associateAddressLine(hq: SupplierAssociate): string | undefined {
  const cityLine = [hq.postcode, hq.city].filter(Boolean).join(" ");
  const parts = [hq.street, cityLine, hq.country].filter((p): p is string => Boolean(p && p.trim()));
  return parts.length > 0 ? parts.join(", ") : undefined;
}

/** What a principal reviews about a prospect's company: head office first, old supplier columns as fallback. */
export interface ReviewedCompany {
  legalName: string;
  vatId?: string;
  address?: string;
  contact?: Contact;
}

export function reviewedCompany(supplier: Supplier, hq: SupplierAssociate | undefined): ReviewedCompany {
  const fallbackContact = supplier.contacts?.find((c) => c.primary) ?? supplier.contacts?.[0];
  if (!hq) {
    return { legalName: supplier.name, vatId: supplier.vatId, address: supplier.address, contact: fallbackContact };
  }
  const c = hq.contacts?.find((x) => x.primary) ?? hq.contacts?.[0];
  return {
    legalName: hq.legalName ?? supplier.name,
    vatId: hq.vatId ?? supplier.vatId,
    address: associateAddressLine(hq) ?? supplier.address,
    contact: c ? { name: c.name, role: c.function ?? "", email: c.email ?? "", phone: c.phone ?? "", primary: c.primary } : fallbackContact,
  };
}
