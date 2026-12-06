import { useCallback, useMemo } from "react";
import { useLynkData } from "@/lib/lynk-data-context";
import { useI18n } from "@/lib/i18n-context";
import { toPortalPrincipals, type PortalPrincipal } from "@/lib/portal-relations";
import { portalStatus, type PortalStatus, type PortalStatusText } from "@/lib/portal-status";
import { formatProfileDate } from "@/lib/profile-i18n";
import { todayIso } from "@/lib/supplier-profile";

/**
 * The signed-in supplier's status with each principal, from the portal-safe
 * projection only. Shared by the Principals page and the portal header banner.
 */
export function usePortalStatuses(supplierId: string) {
  const { portalRelationsFor, docs } = useLynkData();
  const { t } = useI18n();

  const statuses = useMemo(() => {
    // An automatic block names the document only if the supplier can see it among its own.
    const expired = docs.find((d) => d.supplierId === supplierId && d.status === "blocked");
    const today = todayIso();
    return toPortalPrincipals(portalRelationsFor(supplierId)).map(
      (principal): { principal: PortalPrincipal; status: PortalStatus } => ({
        principal,
        status: portalStatus(principal, principal.principalName, today, expired?.documentName),
      })
    );
  }, [portalRelationsFor, docs, supplierId]);

  /** A status text in the screen language: reasons translated, dates formatted. */
  const text = useCallback(
    (s: PortalStatusText) => {
      const vars = { ...s.vars };
      if (vars.reason) vars.reason = t(vars.reason);
      if (vars.doc) vars.doc = t(vars.doc);
      if (vars.date) vars.date = formatProfileDate(vars.date);
      return t(s.key, vars);
    },
    [t]
  );

  return { statuses, text };
}
