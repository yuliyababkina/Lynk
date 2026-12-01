import { PRINCIPALS } from "@/data";
import type { PortalSupplierRelation } from "@/types";

/** A relation as the supplier portal lists it: who the principal is, in a stable order. */
export interface PortalPrincipal extends PortalSupplierRelation {
  principalName: string;
}

/**
 * Principals have no table yet, so their names come from PRINCIPALS — which
 * also fixes the order (the tenant's own principal first), instead of whatever
 * order the database returns.
 */
export function toPortalPrincipals(relations: PortalSupplierRelation[]): PortalPrincipal[] {
  const order = (id: string) => {
    const i = PRINCIPALS.findIndex((p) => p.id === id);
    return i < 0 ? PRINCIPALS.length : i;
  };
  return relations
    .map((r) => ({ ...r, principalName: PRINCIPALS.find((p) => p.id === r.principalId)?.name ?? r.principalId }))
    .sort((a, b) => order(a.principalId) - order(b.principalId));
}
