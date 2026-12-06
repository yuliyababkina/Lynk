import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TaskRow } from "@/components/yarowa/task-group-card";
import { useI18n } from "@/lib/i18n-context";
import { openTasks } from "@/lib/supplier-profile";
import { criticalityLabel } from "@/lib/theme";
import { translateTicketTitle } from "@/lib/ticket-i18n";
import { Text } from "@/shared/ui/typography";
import type { Ticket, User } from "@/types";
import { ticketRowId } from "./ticket-row-id";

/**
 * Open tasks for this supplier, between the header and the tabs, so they show
 * on every tab. Hidden when there are none. Three by priority, "+n more"
 * expands in place. The row opens the ticket drawer; the button runs the
 * action (or opens the drawer on it, decided by the screen).
 */
export function OpenTasks({
  tickets,
  users,
  currentUser,
  activeTicketId,
  onOpenTicket,
  onTicketAction,
  busyTicketId,
}: {
  tickets: Ticket[];
  users: User[];
  currentUser: User;
  /** The ticket open in the drawer, shown as the selected row. */
  activeTicketId: string | undefined;
  onOpenTicket: (t: Ticket) => void;
  onTicketAction: (t: Ticket) => void;
  busyTicketId: string | null;
}) {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  if (tickets.length === 0) return null;
  const { shown, more, total } = openTasks(tickets, expanded);

  return (
    <Card className="mt-4 gap-2">
      <CardHeader>
        <CardTitle>{t("Open tasks · {count}", { count: total })}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="-mx-6 divide-y divide-border border-y border-border">
          {shown.map((ticket) => {
            const assignee = users.find((u) => u.id === ticket.assigneeId);
            const mine = ticket.assigneeId === currentUser.id;
            return (
              <TaskRow
                key={ticket.id}
                id={ticketRowId(ticket.id)}
                className="py-2.5"
                selected={ticket.id === activeTicketId}
                onClick={() => onOpenTicket(ticket)}
                icon={<Badge variant={ticket.criticality}>{t(criticalityLabel[ticket.criticality])}</Badge>}
                title={translateTicketTitle(ticket.title, t)}
                status={
                  <span className="flex items-center gap-1.5">
                    <Text as="span" variant="small">
                      {assignee?.name ?? t("Unassigned")}
                    </Text>
                    {mine && <Badge variant="info">{t("Mine")}</Badge>}
                  </span>
                }
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busyTicketId === ticket.id}
                    onClick={(e) => {
                      // The row opens the drawer; the button does its own thing.
                      e.stopPropagation();
                      onTicketAction(ticket);
                    }}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    {t(ticket.primaryAction)}
                  </Button>
                }
                assignee={<ChevronRight size={16} className="text-muted-foreground" aria-hidden="true" />}
              />
            );
          })}
        </div>
        {more > 0 && (
          <Button variant="ghost" size="sm" className="mt-2" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
            {expanded ? t("Show fewer") : t("+{count} more", { count: more })}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
