import { MessageSquare, Upload } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLynkData } from "@/lib/lynk-data-context";
import { relationshipId } from "@/lib/db";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";
import { usePortalStatuses } from "@/shared/hooks/use-portal-statuses";
import { Heading, Text } from "@/shared/ui/typography";

export interface PortalPrincipalsProps {
  supplierId: string;
  /** Opens the conversation with one principal. */
  onOpenChat?: (relationship: string, principalName: string) => void;
  /** Goes to Documents, for an automatic block that a valid upload lifts. */
  onUploadDocument?: () => void;
}

export function PortalPrincipals({ supplierId, onOpenChat, onUploadDocument }: PortalPrincipalsProps) {
  const { t } = useI18n();
  const { unreadFor, lastMessageFor } = useLynkData();
  /* From the portal-safe projection only — this page never sees the
     principal's internal comment, who blocked, numbers, owner or notes. */
  const { statuses, text } = usePortalStatuses(supplierId);

  return (
    <div className="p-6 space-y-6">
      <div>
        <Heading level={1}>{t("My Principals")}</Heading>
        <p className="text-muted-foreground mt-1">{t("Companies you work with or are onboarding with")}</p>
      </div>

      <div className="space-y-3">
        {statuses.map(({ principal: relationship, status }) => {
          /* The conversation key is derived from the two parties, so this page
             can only ever address its own relationships — and each principal's
             thread stays separate even though one account sees them all. */
          const conversation = relationshipId(relationship.principalId, supplierId);
          const unread = unreadFor(conversation, "supplier");
          const last = lastMessageFor(conversation);

          return (
            <Card key={relationship.id} className="p-4 hover:bg-secondary/50 transition-colors">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold">{relationship.principalName}</h3>
                    <Badge variant={status.badgeVariant}>{text(status.badge)}</Badge>
                    {unread > 0 && (
                      <Badge variant="critical">{t("{count} unread", { count: unread })}</Badge>
                    )}
                  </div>
                  {status.lines.map((line, i) => (
                    <Text
                      key={i}
                      variant="small"
                      className={cn(
                        "mb-1",
                        status.tone === "critical" && "text-critical-ink",
                        status.tone === "warning" && "text-warning-ink"
                      )}
                    >
                      {text(line)}
                    </Text>
                  ))}
                  {status.action === "upload" && onUploadDocument && (
                    <Button size="sm" className="mt-1 mb-3" onClick={onUploadDocument}>
                      <Upload /> {t("Upload document")}
                    </Button>
                  )}
                  <div className="grid grid-cols-3 gap-4 text-sm mb-3 mt-2">
                    <div>
                      <p className="text-muted-foreground">{t("Pending")}</p>
                      <Text variant="stat">{relationship.pendingCount}</Text>
                    </div>
                    <div>
                      <p className="text-muted-foreground">{t("Changes Requested")}</p>
                      <Text variant="stat" className="text-destructive">{relationship.changesRequestedCount}</Text>
                    </div>
                    <div>
                      <p className="text-muted-foreground">{t("Messages")}</p>
                      <Text variant="stat">{unread}</Text>
                    </div>
                  </div>
                  {/* The real last message, not a mock string. */}
                  {last && (
                    <p className="text-xs text-muted-foreground truncate">
                      <span className="font-medium">
                        {last.authorSide === "supplier" ? t("You") : last.authorName}:
                      </span>{" "}
                      {last.body}
                    </p>
                  )}
                </div>
                <Button
                  variant={unread > 0 ? "default" : "outline"}
                  className="ml-4 shrink-0"
                  onClick={() => onOpenChat?.(conversation, relationship.principalName)}
                  aria-label={t("Message {company}", { company: relationship.principalName })}
                >
                  <MessageSquare className="w-4 h-4" />
                  {t("Chat")}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
