/**
 * Supplier portal demo accounts for "Sign in as" on the landing page. Each one
 * shows a different status with Urban Habitat. Names are seed data and stay
 * as they are; `note` is an English source string for t().
 */
export interface PortalAccount {
  supplierId: string;
  person: string;
  company: string;
  note: string | null;
}

export const PORTAL_ACCOUNTS: PortalAccount[] = [
  { supplierId: "supplier_martin_weber", person: "Martin Weber", company: "EuroBau Components", note: null },
  { supplierId: "bauparts", person: "Laura Heinz", company: "BauParts GmbH", note: "blocked for one group company" },
  { supplierId: "steinbach", person: "Jürgen Steinbach", company: "Steinbach Bau GmbH", note: "blocked" },
  { supplierId: "riedel", person: "Petra Riedel", company: "Riedel Fertigungen GmbH", note: "blocked automatically" },
  { supplierId: "hoffmann", person: "Sabine Hoffmann", company: "Hoffmann Gartenbau GmbH", note: "inactive" },
  { supplierId: "novak", person: "Josef Novak", company: "Novak Installationstechnik", note: "prospect" },
];

export const DEFAULT_PORTAL_ACCOUNT = PORTAL_ACCOUNTS[0];
