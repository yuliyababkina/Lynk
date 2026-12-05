import { useCallback } from "react";
import { useLynkData } from "@/lib/lynk-data-context";
import { useI18n } from "@/lib/i18n-context";
import { toast } from "@/lib/toast";
import { todayDisplayDate } from "@/lib/db";
import { resolveTicketTarget, type TicketTarget } from "@/lib/ticket-target";
import { buildPanelModel, type PanelAction, type PanelActionId } from "@/lib/ticket-panel";
import { useInviteReminder } from "@/shared/hooks/use-invite-reminder";
import type { Ticket } from "@/types";

/**
 * Actions that cannot run from a list row: they open a dialog (a reason, a new
 * email), are a decision on an application, or are a four-eyes review where the
 * change itself has to be read first. From a row these open the ticket panel on
 * that action instead of running.
 */
export const INPUT_ACTIONS: PanelActionId[] = [
  "doc-revoke",
  "dgr-reject",
  "dgr-endorse",
  "dgr-final",
  "onb-change-email",
  "onb-accept",
  "onb-request-changes",
  "onb-reject",
];

/**
 * What a ticket's actions do — one implementation for the ticket panel and for
 * list rows (the supplier profile), so a row's action button can never do
 * something different from the same button in the panel.
 */
export function useTicketActions(onResolve: (ticket: Ticket, action: string) => void) {
  const { t } = useI18n();
  const {
    docs,
    contracts,
    dataGovernanceRequests,
    onboardingCases,
    suppliers,
    ticketStatusById,
    currentUser,
    users,
    endorseDataChange,
    approveDataChange,
    renewContract,
  } = useLynkData();
  const sendInviteReminder = useInviteReminder();

  const targetOf = useCallback(
    (ticket: Ticket): TicketTarget =>
      resolveTicketTarget(ticket, { docs, contracts, dataGovernanceRequests, onboardingCases, suppliers }),
    [docs, contracts, dataGovernanceRequests, onboardingCases, suppliers]
  );

  /** The panel's primary action for this ticket, or null when it only offers decisions. */
  const primaryActionOf = useCallback(
    (ticket: Ticket): PanelAction | null => {
      const model = buildPanelModel(ticket, ticketStatusById.get(ticket.id) ?? "To do", targetOf(ticket), t, {
        currentUserId: currentUser.id,
        userName: (id) => users.find((u) => u.id === id)?.name,
        today: todayDisplayDate(),
      });
      return model.actions.find((a) => a.emphasis === "primary") ?? null;
    },
    [ticketStatusById, targetOf, t, currentUser.id, users]
  );

  const run = useCallback(
    async (ticket: Ticket, target: TicketTarget, actionId: PanelActionId) => {
      switch (actionId) {
        case "doc-remind":
          return onResolve(ticket, "Remind");
        case "doc-revoke":
          if (target.kind !== "document") return;
          toast({
            title: t("Supplier access revoked"),
            description: t("{supplier} is blocked from new work orders until {document} is renewed.", {
              supplier: target.doc.supplierName,
              document: t(target.doc.documentName),
            }),
            tone: "warning",
          });
          return;
        case "dgr-endorse":
          if (target.kind !== "data-change") return;
          await endorseDataChange(target.request.id);
          return onResolve(ticket, "Endorse");
        case "dgr-final":
          if (target.kind !== "data-change") return;
          await approveDataChange(target.request.id);
          return onResolve(ticket, "Final approval");
        case "onb-remind":
          if (target.kind !== "onboarding") return;
          if (await sendInviteReminder(target.caseItem, { quietSuccess: true })) onResolve(ticket, "Remind");
          return;
        case "contract-review":
          return onResolve(ticket, "Review");
        case "contract-renew":
          if (target.kind === "contract") await renewContract(target.contract.id);
          return onResolve(ticket, "Renew");
        default:
          return onResolve(ticket, ticket.primaryAction);
      }
    },
    [onResolve, t, endorseDataChange, approveDataChange, sendInviteReminder, renewContract]
  );

  return { targetOf, primaryActionOf, run };
}
