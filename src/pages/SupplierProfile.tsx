import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useLynkData } from "../lib/lynk-data-context";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TabsTriggerWithCount } from "@/components/yarowa/tabs-trigger-with-count";
import { relationshipId } from "@/lib/db";
import { useI18n } from "@/lib/i18n-context";
import {
  orderability,
  pinnedNotes,
  profileIssues,
  runsFromRow,
  profileWarnings,
  servicesForPrincipal,
  todayIso,
  withInheritance,
} from "@/lib/supplier-profile";
import { useSupplierRelation } from "@/shared/hooks/use-supplier-relation";
import { useSupplierNotes } from "@/shared/hooks/use-supplier-notes";
import { useTicketActions } from "@/shared/hooks/use-ticket-actions";
import type { PanelActionId } from "@/lib/ticket-panel";
import { PRINCIPAL_ID } from "@/data";
import type { ActivityEntry, Contract, Ticket, SupplierDoc, ChatContext } from "../types";
import { ProfileHeader } from "./supplier-profile/profile-header";
import { OpenTasks } from "./supplier-profile/profile-open-tasks";
import { InternalSections } from "./supplier-profile/profile-internal";
import { PRINCIPAL_SHORT } from "@/lib/principal";
import { ProfileDialog, type ProfileDialogKind } from "./supplier-profile/profile-dialogs";
import {
  ActivityTab,
  CompanyTab,
  ComplianceTab,
  ContractsTab,
  ServicesTab,
  type ActivityLink,
} from "./supplier-profile/profile-tabs";
import { activityRowId, contractRowId, docRowId, ticketRowId } from "./supplier-profile/ticket-row-id";

// Lazy — pulls the heavy pdfjs-dist bundle (+ worker) into its own chunk that is
// only fetched when a user actually opens the PDF viewer.
const ProfileDocumentReview = lazy(() =>
  import("./supplier-profile/profile-review").then((m) => ({ default: m.ProfileDocumentReview }))
);

/**
 * Supplier profile, principal view (LYNK-114). Structure follows
 * public/wireframes/lynk-114-supplier-profile.html: a header that answers "can
 * we order right now?", then Open tasks, then Company · Services · Compliance ·
 * Contracts · Activity & notes. Principal-internal data comes from useSupplierRelation
 * and is never part of the data the supplier portal loads.
 */
export function SupplierProfile({
  supplierId,
  onBack,
  onSelectTicket,
  activeTicketId,
  onResolveTicket,
  activeContractId,
  onSelectContract,
  onOpenChat,
}: {
  supplierId: string;
  onBack: () => void;
  /** Opens the ticket panel beside the profile; `focusAction` opens it on that action. */
  onSelectTicket: (t: Ticket, opts?: { focusAction?: PanelActionId }) => void;
  /** The ticket open in the panel, if any. */
  activeTicketId?: string;
  /** Resolves a ticket the way the panel does (toast with undo). */
  onResolveTicket: (ticket: Ticket, action: string) => void;
  /** The contract whose ticket is open in the panel, if any. */
  activeContractId?: string;
  /** Opens a contract in the ticket panel beside the profile. */
  onSelectContract: (contract: Contract) => void;
  /** Opens the shell's chat dock on this supplier's conversation. */
  onOpenChat: (
    supplierId: string,
    draftContext?: ChatContext,
    overrides?: { onOpenContext?: (context: ChatContext) => void }
  ) => void;
}) {
  const {
    suppliers,
    tickets,
    ticketStatusById,
    contracts,
    docs,
    onboardingCases,
    users,
    currentUser,
    unreadFor,
    associatesFor,
    activityFor,
  } = useLynkData();
  const { t } = useI18n();
  const {
    relation,
    block,
    unblock,
    reactivate,
    setInactive,
    blockGroupCompany,
    unblockGroupCompany,
    updateClassification,
    assignOwner,
    requestDataUpdate,
  } = useSupplierRelation(supplierId);
  const { notes } = useSupplierNotes(relation?.id);
  const [tab, setTab] = useState("company");
  const [branchId, setBranchId] = useState<string | undefined>(undefined);
  const [dialog, setDialog] = useState<{ kind: ProfileDialogKind; company?: string } | null>(null);
  /** The document review lightbox: which document, and the row to focus on close. */
  const [review, setReview] = useState<{ id: string; from?: string } | null>(null);
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const { targetOf, primaryActionOf, run } = useTicketActions(onResolveTicket);

  /* The row that opened the side panel. When the panel closes (Esc, its close
     button, a resolved ticket), focus goes back to that row if it is still there. */
  const [openerId, setOpenerId] = useState<string | null>(null);
  const panelOpen = Boolean(activeTicketId);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (panelOpen) {
      wasOpen.current = true;
      return;
    }
    if (wasOpen.current && openerId) document.getElementById(openerId)?.focus();
    wasOpen.current = false;
  }, [panelOpen, openerId]);

  const openTicket = (ticket: Ticket, opts?: { focusAction?: PanelActionId }) => {
    setOpenerId(ticketRowId(ticket.id));
    onSelectTicket(ticket, opts);
  };
  // Documents open the full-screen review in place, wherever they are linked from.
  const openDoc = (doc: SupplierDoc, from = docRowId(doc.id)) => setReview({ id: doc.id, from });
  const openContract = (contract: Contract, from = contractRowId(contract.id)) => {
    setOpenerId(from);
    onSelectContract(contract);
  };

  async function ticketAction(ticket: Ticket) {
    const action = primaryActionOf(ticket);
    // Only reminders and approvals run from the row; Renew and anything that
    // needs input open the drawer on that action.
    if (!action || !runsFromRow(action)) {
      openTicket(ticket, { focusAction: action?.id });
      return;
    }
    setBusyTicketId(ticket.id);
    try {
      await run(ticket, targetOf(ticket), action.id);
    } finally {
      setBusyTicketId(null);
    }
  }

  const supplier = suppliers.find((s) => s.id === supplierId);
  if (!supplier) return null;

  const today = todayIso();
  const associates = associatesFor(supplierId);
  const hq = associates.find((a) => a.isHq);
  const current = associates.find((a) => a.id === branchId) ?? hq;
  const { associate, inherited } = current ? withInheritance(current, hq) : { associate: undefined, inherited: new Set<never>() };

  const supplierDocs = docs.filter((d) => d.supplierId === supplierId);
  const supplierContracts = contracts.filter((c) => c.supplierName === supplier.name);
  const openTickets = tickets.filter(
    (tk) => tk.entityName === supplier.name && (ticketStatusById.get(tk.id) ?? tk.status) !== "Resolved"
  );
  const onboardingCase = onboardingCases.find(
    (c) => c.id === `onb-${supplierId}` || c.companyName === supplier.name
  );
  const warnings = profileWarnings({
    docs: supplierDocs,
    contracts: supplierContracts,
    bankAccounts: hq?.bankAccounts ?? null,
    today,
  });
  const order = relation ? orderability(relation, onboardingCase, today) : null;
  const activity = activityFor(supplierId);
  /* An activity entry links to the document or contract it names, when that
     object is on file. activity_log stores no object reference, so entries that
     name nothing stay plain text — nothing looks clickable that isn't. */
  const activityLink = (entry: ActivityEntry): ActivityLink | null => {
    const text = `${entry.action} ${entry.detail ?? ""}`.toLowerCase();
    const rowId = activityRowId(entry.id);
    const contract = supplierContracts.find((c) => c.ref && text.includes(c.ref.toLowerCase()));
    if (contract) {
      return { open: () => openContract(contract, rowId), selected: contract.id === activeContractId && openerId === rowId };
    }
    const doc = supplierDocs.find((d) => {
      const name = d.documentName.toLowerCase();
      return text.includes(name) || text.includes(name.replace(/ (certificate|declaration)$/, ""));
    });
    if (doc) return { open: () => openDoc(doc, rowId), selected: doc.id === review?.id && review?.from === rowId };
    return null;
  };

  const contractsNotActive = supplierContracts.filter((c) => c.status !== "Active").length;
  const problemDocs = warnings.needsReviewCount;
  const company = dialog?.company;
  const issues = profileIssues(warnings, relation?.stage === "prospect");

  const conversation = relationshipId(PRINCIPAL_ID, supplierId);
  function openChat() {
    onOpenChat(supplierId, undefined, {
      // While the profile is up, a document link previews in place rather than
      // sending the manager off to Compliance Monitoring.
      onOpenContext: (context) => {
        const doc = docs.find((d) => d.id === context.id || d.documentName === context.id);
        if (doc) setReview({ id: doc.id });
      },
    });
  }

  return (
    <div className="p-6">
      <ProfileHeader
        supplier={supplier}
        hq={hq}
        associates={associates}
        branchId={current?.id}
        onBranch={setBranchId}
        relation={relation}
        order={order}
        issues={issues}
        pinned={pinnedNotes(notes)}
        contactAssociate={associate}
        users={users}
        currentUser={currentUser}
        unread={unreadFor(conversation, "principal")}
        onBack={onBack}
        onChat={openChat}
        onDialog={(kind) => setDialog({ kind })}
        onGroupDialog={(kind, company) => setDialog({ kind, company })}
        onAssignOwner={(id) => void assignOwner(id).catch(console.error)}
        onOpenTab={setTab}
      />

      {relation && (
        <OpenTasks
          tickets={openTickets}
          users={users}
          currentUser={currentUser}
          activeTicketId={activeTicketId}
          onOpenTicket={(tk) => openTicket(tk)}
          onTicketAction={(tk) => void ticketAction(tk)}
          busyTicketId={busyTicketId}
        />
      )}

      <Tabs value={tab} onValueChange={setTab} className="mt-5 gap-4">
        <TabsList>
          <TabsTrigger value="company">{t("Company")}</TabsTrigger>
          <TabsTrigger value="services">{t("Services")}</TabsTrigger>
          {problemDocs > 0 ? (
            <TabsTriggerWithCount value="compliance" count={problemDocs}>
              {t("Compliance")}
            </TabsTriggerWithCount>
          ) : (
            <TabsTrigger value="compliance">{t("Compliance")}</TabsTrigger>
          )}
          {contractsNotActive > 0 ? (
            <TabsTriggerWithCount value="contracts" count={contractsNotActive}>
              {t("Contracts")}
            </TabsTriggerWithCount>
          ) : (
            <TabsTrigger value="contracts">{t("Contracts")}</TabsTrigger>
          )}
          <TabsTrigger value="activity">{t("Activity & notes")}</TabsTrigger>
        </TabsList>

        <TabsContent value="company">
          <CompanyTab
            associate={associate}
            inherited={inherited}
            associates={associates}
            branchId={current?.id}
            today={today}
            onBranch={setBranchId}
            onRequestUpdate={() => setDialog({ kind: "request" })}
            internal={
              relation && (
                <InternalSections
                  relation={relation}
                  principal={PRINCIPAL_SHORT}
                  canEdit
                  onSaveClassification={updateClassification}
                />
              )
            }
          />
        </TabsContent>
        <TabsContent value="services">
          <ServicesTab services={servicesForPrincipal(associate?.services ?? null, PRINCIPAL_ID)} regions={associate?.regions ?? null} />
        </TabsContent>
        <TabsContent value="compliance">
          <ComplianceTab
            docs={supplierDocs}
            missing={warnings.missing}
            activeId={review?.id}
            onOpen={(id, rowId) => setReview({ id, from: rowId })}
          />
        </TabsContent>
        <TabsContent value="contracts">
          <ContractsTab
            contracts={supplierContracts}
            prospect={relation?.stage === "prospect"}
            activeContractId={activeContractId}
            onOpenContract={(c) => openContract(c)}
          />
        </TabsContent>
        <TabsContent value="activity">
          <ActivityTab entries={activity} linkOf={activityLink} />
        </TabsContent>
      </Tabs>

      {dialog && (
        <ProfileDialog
          key={`${dialog.kind}-${dialog.company ?? ""}`}
          kind={dialog.kind}
          company={dialog.company}
          supplierName={supplier.name}
          onClose={() => setDialog(null)}
          onBlock={company ? (reason) => blockGroupCompany(company, reason) : block}
          onUnblock={
            company
              ? (reason) => unblockGroupCompany(company, reason)
              : dialog.kind === "reactivate"
                ? reactivate
                : unblock
          }
          onInactive={setInactive}
          onRequest={requestDataUpdate}
        />
      )}

      {review && (
        <Suspense fallback={null}>
          <ProfileDocumentReview
            supplierId={supplierId}
            supplierName={supplier.name}
            trade={supplier.trade ?? ""}
            docs={supplierDocs}
            missing={warnings.missing}
            initialId={review.id}
            returnFocusId={review.from}
            onClose={() => setReview(null)}
          />
        </Suspense>
      )}
    </div>
  );
}
