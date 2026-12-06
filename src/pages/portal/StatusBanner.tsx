import { Button } from "@/components/ui/button";
import { AlertBanner } from "@/components/yarowa/alert-banner";
import { useI18n } from "@/lib/i18n-context";
import { portalBanner } from "@/lib/portal-status";
import { usePortalStatuses } from "@/shared/hooks/use-portal-statuses";

/**
 * Portal header banner when a principal has blocked or paused orders, worst
 * first. Same texts as the Principals page; nothing internal.
 */
export function PortalStatusBanner({ supplierId, onOpenPrincipals }: { supplierId: string; onOpenPrincipals: () => void }) {
  const { t } = useI18n();
  const { statuses, text } = usePortalStatuses(supplierId);
  const banner = portalBanner(statuses.map((s) => ({ principal: s.principal.principalName, status: s.status })));
  if (!banner) return null;
  const first = banner.items[0];
  const title =
    first.status.kind === "inactive"
      ? t("{principal}: orders paused", { principal: first.principal })
      : first.status.kind === "partial"
        ? t("{principal}: blocked for some group companies", { principal: first.principal })
        : t("{principal} has blocked new orders", { principal: first.principal });
  return (
    <div className="px-6 pt-6">
      <AlertBanner type={banner.tone === "critical" ? "error" : banner.tone === "warning" ? "warning" : "neutral"} title={title}>
        <span className="grid gap-1">
          {banner.items.map(({ principal, status }) => (
            <span key={principal}>
              {banner.items.length > 1 && `${principal}: `}
              {status.lines.map(text).join(" ")}
            </span>
          ))}
          <span>
            <Button variant="link" size="xs" className="h-auto p-0" onClick={onOpenPrincipals}>
              {t("View your principals")}
            </Button>
          </span>
        </span>
      </AlertBanner>
    </div>
  );
}
