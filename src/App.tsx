import { useEffect, useState, useMemo, lazy, Suspense } from "react";
import { Sidebar } from "@/components/yarowa/sidebar";
import { NAV as LYNK_NAV } from "@/lib/lynk-nav";
import { FEATURES } from "@/lib/features";
import { Plus, ShieldCheck } from "lucide-react";
import { SidebarProvider, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from "@/components/ui/sidebar";
import { MfeSidebar } from "@/shell/MfeSidebar";
import { Region } from "@/shell/inspector";
import { ChatDock } from "@/components/yarowa/chat-dock";
import { useChatDock, type ChatConversation } from "@/shared/hooks/use-chat-dock";
import { TopHeader } from "@/components/yarowa/top-header";
import { TicketDrawer } from "@/components/yarowa/ticket-drawer";
import { contractTicket, findLinkedObject, type LinkedKind } from "@/lib/ticket-target";
import type { PanelActionId } from "@/lib/ticket-panel";
import { ComplianceDrawer } from "@/components/yarowa/compliance-drawer";
import { RenewalReview } from "@/shell/renewal-review";
import { DEFAULT_PORTAL_ACCOUNT, PORTAL_ACCOUNTS, type PortalAccount } from "@/lib/portal-accounts";
import { clearPendingEntry, readPendingEntry } from "@/lib/principal";
import { Toaster } from "@/components/yarowa/toast";
import { toast } from "@/lib/toast";
import { actionResult } from "@/lib/ticket-actions";
import { onboardingSupplierId, relationshipId } from "@/lib/db";
import { NotificationBell } from "@/components/yarowa/notification-bell";
import { PRINCIPAL_ID } from "@/data";
import {
  PRINCIPAL_COMPANY,
  PROCUREMENT_MANAGER,
  PROCUREMENT_MANAGER_ROLE,
} from "@/lib/principal";
import { useI18n } from "@/lib/i18n-context";
import { useLynkData } from "./lib/lynk-data-context";
import { Landing } from "./pages/Landing";
import type { Ticket, SupplierDoc, Contract, ChatContext } from "./types";
import type { LandingRole } from "./pages/Landing";

// Route-level code splitting: each view/portal loads its own chunk on demand,
// keeping the initial bundle to the landing page + shell. Landing stays eager
// (it's the entry screen). Named exports are mapped to `default` for lazy().
const SupplierPortal = lazy(() => import("./pages/SupplierPortal").then((m) => ({ default: m.SupplierPortal })));
const ProspectOnboarding = lazy(() => import("./pages/ProspectOnboarding").then((m) => ({ default: m.ProspectOnboarding })));
const Dashboard = lazy(() => import("./pages/Dashboard").then((m) => ({ default: m.Dashboard })));
const SuppliersOverview = lazy(() => import("./pages/SuppliersOverview").then((m) => ({ default: m.SuppliersOverview })));
const SupplierProfile = lazy(() => import("./pages/SupplierProfile").then((m) => ({ default: m.SupplierProfile })));
const ComplianceMonitoring = lazy(() => import("./pages/ComplianceMonitoring").then((m) => ({ default: m.ComplianceMonitoring })));
const ContractManagement = lazy(() => import("./pages/ContractManagement").then((m) => ({ default: m.ContractManagement })));
const DataGovernance = lazy(() => import("./pages/DataGovernance").then((m) => ({ default: m.DataGovernance })));
const Onboarding = lazy(() => import("./pages/Onboarding").then((m) => ({ default: m.Onboarding })));
const ServiceCatalogue = lazy(() => import("./pages/ServiceCatalogue").then((m) => ({ default: m.ServiceCatalogue })));
const Reporting = lazy(() => import("./pages/Reporting").then((m) => ({ default: m.Reporting })));
// Large (~558 lines) and only opened behind a button — split it out too.
const InviteSupplierModal = lazy(() =>
  import("@/components/yarowa/invite-supplier-modal").then((m) => ({ default: m.InviteSupplierModal }))
);

// Lightweight fallback shown while a view chunk is fetched.
function ViewFallback() {
  return <div className="flex-1" aria-busy="true" />;
}

export type View =
  | "dashboard"
  | "suppliers"
  | "supplier-profile"
  | "data-governance"
  | "onboarding"
  | "compliance"
  | "contracts"
  | "reporting"
  | "service-catalogue";

/** The record kind a workspace selects, for the views that open one record. */
const VIEW_KIND: Partial<Record<View, LinkedKind>> = {
  compliance: "document",
  contracts: "contract",
  "data-governance": "data-change",
  onboarding: "onboarding",
};

const VIEW_LABEL: Record<View, string> = {
  dashboard: "Dashboard",
  suppliers: "Suppliers Overview",
  "supplier-profile": "Supplier Profile",
  "data-governance": "Data Governance",
  onboarding: "Onboarding",
  compliance: "Compliance Monitoring",
  contracts: "Contract Management",
  reporting: "Reporting",
  "service-catalogue": "Service Catalogue",
};

export interface AppProps {
  /**
   * Running as a micro frontend inside the platform shell. The shell owns the
   * header (app switcher, language, user), so Lynk drops its own account
   * switcher and language toggle, skips the roles board and renders its inner
   * menu with the shared MfeSidebar.
   */
  embedded?: boolean;
}

export default function App({ embedded = false }: AppProps = {}) {
  // Role/persona switcher
  /* A tenant switch on the landing page reloads the app; this picks up where it was going. */
  const [pending] = useState(() => (embedded ? null : readPendingEntry()));
  useEffect(() => clearPendingEntry(), []);
  const [role, setRole] = useState<LandingRole | null>(embedded ? "pm" : ((pending?.role as LandingRole | undefined) ?? null));
  /** The supplier portal account picked on the landing page ("Sign in as"). */
  const [portalAccount, setPortalAccount] = useState<PortalAccount>(
    () => PORTAL_ACCOUNTS.find((a) => a.supplierId === pending?.accountId) ?? DEFAULT_PORTAL_ACCOUNT
  );

  // Real magic-link invitations land here as ?invite=<token>. Once the
  // onboarding cases are loaded we resolve the token to a specific prospect
  // (see the effect below) instead of falling back to the fixed demo persona.
  // `undefined` = no token in the URL, `null` = token present but not found
  // (invalid/expired link), object = resolved successfully.
  const [inviteProspect, setInviteProspect] = useState<
    { id: string; companyName: string; contactName?: string } | null | undefined
  >(
    undefined
  );

  const {
    tickets: TICKETS,
    docs: DOCS,
    contracts: CONTRACTS,
    suppliers: SUPPLIERS,
    onboardingCases: ONBOARDING_CASES,
    dataGovernanceRequests: DATA_GOVERNANCE_REQUESTS,
    resolvedTicketIds,
    resolveTicket: persistResolveTicket,
    unresolveTicket,
    decideRenewal: persistDecideRenewal,
    addOnboardingCase,
    unreadRelationships,
    messagesFor,
    currentUser,
  } = useLynkData();
  const { t } = useI18n();
  /** The PM shell's single open conversation — see ChatDock. */
  const chat = useChatDock();

  /* Resolved whenever the onboarding cases change (first render included),
     adjusted while rendering instead of in an effect. The token itself is fixed
     for the life of the page. */
  const [inviteToken] = useState(() => new URLSearchParams(window.location.search).get("invite"));
  // Remembers a token we already accepted, so a data refresh can't revoke it.
  const [acceptedToken, setAcceptedToken] = useState<string | null>(null);
  const [casesResolved, setCasesResolved] = useState<typeof ONBOARDING_CASES | null>(null);
  if (casesResolved !== ONBOARDING_CASES) {
    setCasesResolved(ONBOARDING_CASES);
    if (!inviteToken) {
      if (inviteProspect !== undefined) setInviteProspect(undefined);
    } else {
      const match = ONBOARDING_CASES.find((c) => c.inviteToken === inviteToken);
      if (match) {
        setAcceptedToken(inviteToken);
        setInviteProspect({
          id: onboardingSupplierId(match.id),
          companyName: match.companyName,
          contactName: match.contactName,
        });
        setRole("prospect");
      } else if (acceptedToken !== inviteToken) {
        // Only reject a token we never resolved. This re-runs on every change
        // to the onboarding cases, so without this guard any later update that
        // touched the prospect's case would eject them from their own
        // onboarding with "this invitation link isn't valid".
        setInviteProspect(null);
      }
    }
  }

  const [view, setView] = useState<View>("dashboard");
  const [activeTicket, setActiveTicket] = useState<Ticket | null>(null);
  /** Set when a list row's action button opened the panel: that action gets focus. */
  const [activeTicketAction, setActiveTicketAction] = useState<PanelActionId | undefined>(undefined);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [pendingSelected, setPendingSelected] = useState<string | null>(null);
  /* "Open full review" from a ticket: the onboarding case opens in its review. */
  const [pendingReview, setPendingReview] = useState(false);
  const [activeDoc, setActiveDoc] = useState<SupplierDoc | null>(null);
  const [reviewDoc, setReviewDoc] = useState<SupplierDoc | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const unresolvedTickets = TICKETS.filter(
    (ticket) => !resolvedTicketIds.has(ticket.id) && ticket.status !== "Resolved" && !ticket.resolved
  );

  /* Every supplier the Principal has a conversation with. The PM sees only its
     own tenant's relationships — the other principals in the mock data are the
     supplier's business, not Urban Habitat's. */
  const chatableSuppliers = useMemo(
    () =>
      SUPPLIERS.map((s) => ({
        id: s.id,
        name: s.name,
        conversation: relationshipId(PRINCIPAL_ID, s.id),
      })),
    [SUPPLIERS]
  );

  const bellEntries = useMemo(
    () =>
      unreadRelationships(
        "principal",
        chatableSuppliers.map((s) => s.conversation)
      ).map(({ relationship, count }) => ({
        relationship,
        title: chatableSuppliers.find((s) => s.conversation === relationship)?.name ?? "",
        count,
        latest: messagesFor(relationship).slice(-1)[0],
      })),
    [chatableSuppliers, unreadRelationships, messagesFor]
  );

  const sidebarBadgeCounts: Partial<Record<View, number>> = {
    "data-governance": unresolvedTickets.filter(
      (ticket) => ticket.source === "data-governance" || ticket.source === "data-quality"
    ).length,
    onboarding: unresolvedTickets.filter(
      (ticket) => ticket.source === "onboarding" || ticket.source === "prospect"
    ).length,
    compliance: unresolvedTickets.filter((ticket) => ticket.source === "compliance-monitoring").length,
    contracts: unresolvedTickets.filter((ticket) => ticket.source === "contracts").length,
  };

  // Handle role selection from landing page
  function handleSelectRole(selectedRole: LandingRole, account?: PortalAccount) {
    if (account) setPortalAccount(account);
    setRole(selectedRole);
  }

  // Switch back to landing (role switcher)
  function handleSwitchAccount() {
    setRole(null);
  }

  function navigate(v: View, selectedId?: string, opts?: { review?: boolean }) {
    // The same lookup the ticket panel resolves its record with, so "Open in …"
    // and a chat context link land on the record the panel showed.
    const kind = VIEW_KIND[v];
    const object = kind
      ? findLinkedObject(kind, selectedId, {
          docs: DOCS,
          contracts: CONTRACTS,
          dataGovernanceRequests: DATA_GOVERNANCE_REQUESTS,
          onboardingCases: ONBOARDING_CASES,
          suppliers: SUPPLIERS,
        })
      : null;
    // Contracts have no panel of their own: the contract opens in the ticket
    // panel, as it does from a row in Contract Management.
    const contract = object?.kind === "contract" ? object.contract : undefined;
    setActiveTicket(contract ? ticketForContract(contract) : null);
    setPendingReview(Boolean(opts?.review));
    // Opening a ticket in Compliance Monitoring should surface the linked
    // document's drawer, not merely highlight its row.
    const doc = object?.kind === "document" ? object.doc : undefined;
    setActiveDoc(doc ?? null);
    // Opening that drawer takes the rail, so the chat gives it up.
    if (doc) chat.close();
    // A record view only selects a record that exists; a stale id opens the
    // workspace with nothing selected rather than something else.
    setPendingSelected(kind ? (object ? (selectedId ?? null) : null) : (selectedId ?? null));
    setView(v);
  }

  // resolvedIds keeps the same name/shape the pages already expect; it's now
  // backed by the DB (via LynkDataContext) instead of local-only state, so a
  // resolved ticket stays resolved across reloads and browser sessions.
  const resolvedIds = resolvedTicketIds;

  function resolveTicket(ticket: Ticket, action: string) {
    persistResolveTicket(ticket, action);
    setActiveTicket((cur) => (cur?.id === ticket.id ? null : cur));
    const result = actionResult(action);
    toast({
      title: result.title,
      description: `${ticket.entityName} · ${ticket.title}`,
      tone: result.tone,
      action: {
        label: t("Undo"),
        onClick: () => unresolveTicket(ticket.id),
      },
    });
  }

  // A renewal decision is the same act no matter where it was triggered from, so
  // it clears the lightbox and closes the compliance drawer. The document status
  // and the linked ticket are persisted in LynkDataContext.decideRenewal, so
  // every caller gets them and they survive a reload.
  function decideRenewal(doc: SupplierDoc, decision: "accept" | "reject") {
    persistDecideRenewal(doc, decision);
    if (decision === "accept") {
      toast({
        title: t("Renewal accepted"),
        description:
          doc.status === "blocked"
            ? t("{supplier} reactivated for work orders.", { supplier: doc.supplierName })
            : t("New version of {document} is now active.", { document: doc.documentName }),
        tone: "success",
      });
    } else {
      toast({
        title: t("Renewal rejected"),
        description: t("{supplier} asked to re-upload {document}.", {
          supplier: doc.supplierName,
          document: doc.documentName,
        }),
        tone: "warning",
      });
    }
    setReviewDoc(null);
    setActiveDoc(null);
    // An accepted renewal settles its ticket (closed in decideRenewal), so its
    // panel closes too. A rejected one stays open on the resubmission state.
    if (decision === "accept") setActiveTicket(null);
  }

  function openProfile(id: string) {
    setActiveTicket(null);
    setActiveDoc(null);
    setSelectedSupplierId(id);
    setView("supplier-profile");
  }

  // Tickets reference a supplier by display name; resolve it to the profile.
  function openSupplierByName(name: string) {
    const match = SUPPLIERS.find((s) => s.name === name);
    if (match) openProfile(match.id);
    else navigate("suppliers");
  }

  /*
   * Every PM-side Chat button lands here: the conversation opens beside
   * whatever the manager is already looking at, rather than sending them to
   * the supplier profile first. The ticket travels in as the composer's
   * attached context, so the supplier still sees what it is about.
   *
   * The PM writes on behalf of the Principal running this tenant, so the
   * relationship is always that principal's — never another's.
   */
  function openSupplierChat(
    supplierId: string,
    draftContext?: ChatContext,
    /* A page that knows more than the supplier record does — the prospect
       review knows the application's status and its contact — refines the
       header and the context handler without owning a panel of its own. */
    overrides?: Partial<ChatConversation>
  ) {
    const supplier = SUPPLIERS.find((s) => s.id === supplierId);
    if (!supplier) return;
    /* One rail at a time: at 1280px a ticket drawer and the chat side by side
       leave the page itself unreadable. The ticket's context travels into the
       composer anyway, so nothing is lost by closing it. */
    setActiveTicket(null);
    setActiveDoc(null);
    chat.open({
      relationship: relationshipId(PRINCIPAL_ID, supplierId),
      side: "principal",
      author: {
        side: "principal",
        name: PROCUREMENT_MANAGER,
        company: PRINCIPAL_COMPANY,
        role: PROCUREMENT_MANAGER_ROLE,
      },
      title: supplier.name,
      // Trade and region are reference data, same as everywhere else.
      subtitle: `${t(supplier.trade)} · ${t(supplier.region)}`,
      // An inactive supplier keeps its history but takes no new messages.
      readOnlyReason:
        supplier.stage === "inactive"
          ? t("This relationship is inactive, so the conversation is closed. It stays here for your records.")
          : undefined,
      draftContext,
      onOpenContext: (context) => {
        // Navigation only — go to where the linked thing lives.
        if (context.type === "document") navigate("compliance", context.id);
        else if (context.type === "data-change") navigate("data-governance", context.id);
        else navigate("onboarding", context.id);
      },
      // LYNK-118: no link to the hidden Data Governance page.
      canOpenContext: (context) => context.type !== "data-change" || FEATURES.dataGovernancePage,
      ...overrides,
    });
  }

  /* A contract opens as its open Task Queue ticket when it has one, so status
     and assignee are the real ones; otherwise as a ticket built from it. */
  function ticketForContract(c: Contract): Ticket {
    return (
      TICKETS.find(
        (x) => x.source === "contracts" && x.targetId === c.id && !resolvedTicketIds.has(x.id)
      ) ?? contractTicket(c)
    );
  }

  function selectTicket(t: Ticket, opts?: { focusAction?: PanelActionId }) {
    setActiveDoc(null);
    setActiveTicket(t);
    setActiveTicketAction(opts?.focusAction);
    // One rail at a time, in both directions — see openSupplierChat.
    chat.close();
  }

  // A magic-link click carried a token that doesn't match any prospect
  // (expired, already used, or mistyped) — say so instead of silently
  // dropping them on the generic landing/role picker.
  if (inviteProspect === null) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background text-foreground">
        <div className="text-center max-w-sm">
          <div className="font-semibold mb-1">{t("This invitation link isn't valid")}</div>
          <div className="text-sm text-muted-foreground">
            {t("It may have expired or already been used. Contact the company that invited you for a new link.")}
          </div>
        </div>
      </div>
    );
  }

  // Show landing page if no role selected
  if (!role) {
    return <Landing onSelectRole={handleSelectRole} />;
  }

  // Render Supplier Portal for supplier/prospect roles
  if (role === "supplier") {
    return (
      <Suspense fallback={<ViewFallback />}>
        <SupplierPortal
          supplierName={portalAccount.person}
          supplierId={portalAccount.supplierId}
          onSwitchAccount={handleSwitchAccount}
        />
      </Suspense>
    );
  }

  // Prospects go through the onboarding wizard (fill profile + upload docs +
  // submit for review) rather than the full supplier portal.
  if (role === "prospect") {
    return (
      <Suspense fallback={<ViewFallback />}>
        <ProspectOnboarding
          supplierName={inviteProspect?.companyName ?? "Yilmaz Elektrotechnik GmbH"}
          supplierId={inviteProspect?.id ?? "supplier_mehmet_yilmaz"}
          contactName={inviteProspect?.contactName}
          onSwitchAccount={handleSwitchAccount}
        />
      </Suspense>
    );
  }

  // Render PM app for PM role
  return (
    <div
      className={
        embedded
          ? "flex h-full w-full overflow-hidden bg-background text-foreground"
          : "flex h-screen w-screen overflow-hidden bg-background text-foreground"
      }
    >
      {embedded ? (
        <SidebarProvider className="h-full min-h-0 w-auto shrink-0">
          <Region owner="mfe" label={t("inner menu")} className="h-full">
            <MfeSidebar
              appName="Supplier Management"
              appIcon={ShieldCheck}
              items={LYNK_NAV.map((n) => ({ ...n, badge: sidebarBadgeCounts[n.id] }))}
              activeId={view === "supplier-profile" ? "suppliers" : view}
              onSelect={(id) => navigate(id as View)}
              footer={
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton onClick={() => setInviteOpen(true)}>
                      <Plus />
                      <span>{t("Invite Supplier")}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              }
            />
          </Region>
        </SidebarProvider>
      ) : (
        <Sidebar
          view={view}
          onNavigate={(v) => navigate(v)}
          onInvite={() => setInviteOpen(true)}
          badgeCounts={sidebarBadgeCounts}
          collapsed={!sidebarOpen}
          onToggleCollapse={() => setSidebarOpen((open) => !open)}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0 bg-sidebar">
        <TopHeader
          currentLabel={VIEW_LABEL[view]}
          onSwitchAccount={embedded ? undefined : handleSwitchAccount}
          showLanguage={!embedded}
          accountInitials={currentUser.avatarInitials}
          trailing={
            <NotificationBell
              entries={bellEntries}
              onOpen={(relationship) => {
                // Opens the conversation itself, wherever the manager is.
                const match = chatableSuppliers.find((s) => s.conversation === relationship);
                if (match) openSupplierChat(match.id);
              }}
            />
          }
        />

        <div className="flex-1 flex min-w-0 overflow-hidden">
          <main className="flex-1 overflow-y-auto min-w-0">
            <Suspense fallback={<ViewFallback />}>
            {view === "dashboard" && (
              <Dashboard
                onSelectTicket={selectTicket}
                onOpenSupplier={openSupplierByName}
                resolvedIds={resolvedIds}
                onResolve={resolveTicket}
                onOpenChat={openSupplierChat}
              />
            )}
            {view === "suppliers" && (
              <SuppliersOverview
                onOpenProfile={openProfile}
                onInvite={() => setInviteOpen(true)}
                initialSelectedId={pendingSelected}
              />
            )}
            {view === "supplier-profile" && selectedSupplierId && (
              <SupplierProfile
                supplierId={selectedSupplierId}
                onBack={() => setView("suppliers")}
                onSelectTicket={selectTicket}
                activeTicketId={activeTicket?.id}
                onResolveTicket={resolveTicket}
                onSelectContract={(c: Contract) => navigate("contracts", c.id)}
                onOpenChat={openSupplierChat}
              />
            )}
            {/* Keyed by the record so a second "Open in …" while the workspace is
                already showing still opens the new record. */}
            {/* LYNK-118: hidden behind FEATURES.dataGovernancePage. */}
            {view === "data-governance" && FEATURES.dataGovernancePage && (
              <DataGovernance key={pendingSelected ?? ""} initialSelectedId={pendingSelected} />
            )}
            {view === "onboarding" && (
              <Onboarding
                key={`${pendingSelected ?? ""}:${pendingReview}`}
                initialSelectedId={pendingSelected}
                initialReviewing={pendingReview}
                onOpenChat={openSupplierChat}
              />
            )}
            {view === "compliance" && (
              <ComplianceMonitoring
                onSelectDoc={(doc: SupplierDoc) => {
                  setActiveTicket(null);
                  setActiveDoc(doc);
                  chat.close();
                }}
                selectedDocId={activeDoc?.id ?? pendingSelected}
                initialSelectedId={pendingSelected}
              />
            )}
            {view === "contracts" && (
              <ContractManagement
                onSelectContract={(c: Contract) => selectTicket(ticketForContract(c))}
                initialSelectedId={pendingSelected}
              />
            )}
            {view === "reporting" && <Reporting />}
            {view === "service-catalogue" && <ServiceCatalogue initialSelectedId={pendingSelected} />}
            </Suspense>
          </main>

          {activeDoc ? (
            <ComplianceDrawer doc={activeDoc} onClose={() => setActiveDoc(null)} onReview={setReviewDoc} />
          ) : activeTicket ? (
            <TicketDrawer
              key={`${activeTicket.id}:${activeTicketAction ?? ""}`}
              ticket={activeTicket}
              focusActionId={activeTicketAction}
              onClose={() => setActiveTicket(null)}
              onNavigate={navigate}
              onOpenSupplier={openSupplierByName}
              onResolve={resolveTicket}
              onReview={setReviewDoc}
              onOpenChat={openSupplierChat}
            />
          ) : null}

          <ChatDock conversation={chat.conversation} onClose={chat.close} />
        </div>
      </div>

      {reviewDoc && (
        <RenewalReview
          doc={reviewDoc}
          onClose={() => setReviewDoc(null)}
          onDecision={(decision) => decideRenewal(reviewDoc, decision)}
        />
      )}

      {inviteOpen && (
        <Suspense fallback={null}>
          <InviteSupplierModal
            open={inviteOpen}
            onClose={() => setInviteOpen(false)}
            onCreateProspect={(c) => addOnboardingCase(c)}
          />
        </Suspense>
      )}

      <Toaster />
    </div>
  );
}
