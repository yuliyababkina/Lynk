import { useMemo, useState, type ComponentProps, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, within } from "storybook/test";
import { LynkDataProvider } from "@/lib/LynkDataContext";
import { LynkDataCtx, useLynkData } from "@/lib/lynk-data-context";
import type { Ticket, TicketStatus } from "@/types";
import { TicketDrawer } from "./ticket-drawer";
import {
  ALL_FIXTURE_STATES,
  FIXTURE_TYPES,
  buildFixture,
  type FixtureState,
  type FixtureType,
  type TicketFixture,
} from "./ticket-drawer.fixtures";

/*
 * Every ticket type and state of the Task side panel, as it renders in the app.
 *
 * Stories run with Supabase off, on the static dataset, which holds no records
 * a ticket could link to. So each story builds one fixture (ticket-drawer.fixtures.ts)
 * and lays it over the real LynkDataProvider: the real TicketDrawer then
 * resolves the ticket and builds its panel exactly as in the app. Writes
 * (endorse, renew, accept…) are no-ops here; the ticket's status and assignee
 * are kept in story state so the menus still work.
 */

type DrawerProps = ComponentProps<typeof TicketDrawer>;

interface FixtureArgs {
  /** Which workspace the ticket comes from. */
  type: FixtureType;
  /** The linked record's state. A state that doesn't belong to `type` falls back to the type's first state. */
  state: FixtureState;
  /** Data Governance, endorsed: the first review was given by you (four eyes: Final approval is disabled). */
  endorsedByMe: boolean;
  /** The ticket points at a record that no longer exists. */
  recordMissing: boolean;
  /** The ticket's own workflow status. Resolved removes Escalate. */
  ticketStatus: TicketStatus;
}

type StoryArgs = Omit<DrawerProps, "ticket"> & FixtureArgs;

/** Story writes go nowhere. */
const noop = async () => {};

/** Lays the fixture over the live data, keeping the ticket's status and assignee in story state. */
function FixtureData({ fixture, ticketStatus, children }: { fixture: TicketFixture; ticketStatus: TicketStatus; children: ReactNode }) {
  const live = useLynkData();
  const [status, setStatus] = useState(ticketStatus);
  const [assigneeId, setAssigneeId] = useState<string | null>(live.currentUser.id);
  const value = useMemo(
    () => ({
      ...live,
      docs: fixture.docs,
      contracts: fixture.contracts,
      dataGovernanceRequests: fixture.dataGovernanceRequests,
      onboardingCases: fixture.onboardingCases,
      suppliers: fixture.suppliers,
      tickets: [{ ...fixture.ticket, assigneeId }],
      ticketStatusById: new Map([[fixture.ticket.id, status]]),
      setTicketStatus: (_: Ticket, s: TicketStatus) => setStatus(s),
      setTicketAssignee: (_: Ticket, id: string | null) => setAssigneeId(id),
      endorseDataChange: noop,
      approveDataChange: noop,
      rejectDataChange: noop,
      updateOnboardingEmail: noop,
      renewContract: noop,
      reviewProspect: noop,
      recordInviteReminder: () => {},
    }),
    [live, fixture, status, assigneeId]
  );
  return <LynkDataCtx.Provider value={value}>{children}</LynkDataCtx.Provider>;
}

function FixtureDrawer({ type, state, endorsedByMe, recordMissing, ticketStatus, ...handlers }: StoryArgs) {
  const { currentUser } = useLynkData();
  const fixture = useMemo(
    () => buildFixture({ type, state, endorsedByMe, recordMissing, currentUserId: currentUser.id }),
    [type, state, endorsedByMe, recordMissing, currentUser.id]
  );
  // A new key per control change, so story state starts from the controls again.
  const key = [fixture.ticket.id, endorsedByMe, recordMissing, ticketStatus].join("|");
  return (
    <FixtureData key={key} fixture={fixture} ticketStatus={ticketStatus}>
      <TicketDrawer ticket={fixture.ticket} {...handlers} />
    </FixtureData>
  );
}

/* No `component`: the ticket comes from the fixture, so the controls are the fixture's, not TicketDrawer's props. */
const meta: Meta<StoryArgs> = {
  title: "Custom/Ticket Drawer",
  tags: ["ai-generated", "autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component: [
          "The **Task side panel**: what opens when a ticket is clicked on the Dashboard / Task Queue. It shows the ticket and the one record it is about (a compliance document, a data-change request, an onboarding application or a contract) the way that record's workspace shows it, with the actions that fit its state.",
          "",
          "**Skeleton**, always in this order (sections without content are left out): header (criticality, source, record status, copy link) → ownership (ticket status, assignee) → ticket (title, entity, opened) → record (name, facts, body) → alert → actions (recommended first; destructive actions sit apart behind a separator and ask to confirm) → history (latest first, the rest behind a toggle) → links (Open full review, Open in …) → footer (Escalate, Chat).",
          "",
          "**Footer rule:** Escalate only when the ball is with us and the item is open. Waiting on the other party (renewal sent, changes requested, contract sent) or closed (approved, rejected, accepted, opted out, or the ticket is Resolved) → Chat only.",
          "",
          "The state rules live in `src/lib/ticket-panel.ts` and are unit-tested there. Stories use story-only fixtures (`ticket-drawer.fixtures.ts`); use **Playground** to switch type, state and ticket status with controls.",
        ].join("\n"),
      },
    },
  },
  decorators: [
    (Story) => (
      <LynkDataProvider>
        <div className="flex h-[760px] justify-end bg-muted/40">
          <Story />
        </div>
      </LynkDataProvider>
    ),
  ],
  argTypes: {
    type: { control: "select", options: FIXTURE_TYPES, description: "Which workspace the ticket comes from." },
    state: {
      control: "select",
      options: ALL_FIXTURE_STATES,
      description: "The linked record's state. A state that doesn't belong to `type` shows the type's first state.",
    },
    endorsedByMe: {
      control: "boolean",
      description: "Data Governance, endorsed: you gave the first review, so Final approval is disabled (four eyes).",
    },
    recordMissing: { control: "boolean", description: "The ticket points at a record that no longer exists." },
    ticketStatus: {
      control: "select",
      options: ["To do", "In progress", "Resolved"] satisfies TicketStatus[],
      description: "The ticket's own workflow status. Resolved removes Escalate.",
    },
    onClose: { table: { disable: true } },
    onNavigate: { table: { disable: true } },
    onOpenSupplier: { table: { disable: true } },
    onResolve: { table: { disable: true } },
    onReview: { table: { disable: true } },
    onOpenChat: { table: { disable: true } },
  },
  args: {
    type: "Compliance",
    state: "warning-60",
    endorsedByMe: false,
    recordMissing: false,
    ticketStatus: "To do",
    onClose: fn(),
    onNavigate: fn(),
    onOpenSupplier: fn(),
    onResolve: fn(),
    onReview: fn(),
    onOpenChat: fn(),
  },
  render: (args) => <FixtureDrawer {...args} />,
};

export default meta;
type Story = StoryObj<StoryArgs>;

/** A resolved ticket is closed: whatever the record's state, there is nothing left to escalate. */
const noEscalate: Story["play"] = async ({ canvas }) => {
  await expect(await canvas.findByRole("button", { name: /chat/i })).toBeInTheDocument();
  await expect(canvas.queryByRole("button", { name: /escalate/i })).not.toBeInTheDocument();
};

/* ── Playground ───────────────────────────────────────────────────────── */

/** Every type and state from the controls. A state that doesn't belong to the chosen type shows the type's first state. */
export const Playground: Story = { name: "Playground" };

/* ── Compliance ───────────────────────────────────────────────────────── */

export const ComplianceWarning60: Story = {
  name: "Compliance · 60-day warning",
  args: { type: "Compliance", state: "warning-60" },
};

export const ComplianceWarning30: Story = {
  name: "Compliance · 30-day auto-notify",
  args: { type: "Compliance", state: "warning-30" },
};

export const CompliancePendingReview: Story = {
  name: "Compliance · Pending review (with renewal)",
  args: { type: "Compliance", state: "pending-review" },
};

/** Revoke sits apart behind a separator and asks to confirm before anything happens. */
export const ComplianceRejected: Story = {
  name: "Compliance · Rejected — resubmit",
  args: { type: "Compliance", state: "rejected-resubmit" },
  play: async ({ canvas, userEvent, canvasElement }) => {
    // The reason shows in the alert and as the latest history entry.
    await expect(await canvas.findByText(/rejected in review: missing signature page/i)).toBeInTheDocument();
    const revoke = canvas.getByRole("button", { name: /revoke supplier access/i });
    await expect(revoke.previousElementSibling?.getAttribute("data-slot")).toBe("separator");
    await userEvent.click(revoke);
    // The dialog renders in a portal, outside the canvas.
    const dialog = await within(canvasElement.ownerDocument.body).findByRole("alertdialog");
    await expect(within(dialog).getByText(/revoke .*access\?/i)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: /cancel/i }));
  },
};

export const ComplianceBlocked: Story = {
  name: "Compliance · Blocked",
  args: { type: "Compliance", state: "blocked" },
};

/** No ticket is raised on a valid document; one that still points at one was settled after it went up. */
export const ComplianceValid: Story = {
  name: "Compliance · Valid (already settled)",
  args: { type: "Compliance", state: "valid" },
};

export const ComplianceResolved: Story = {
  name: "Compliance · Resolved (60-day warning)",
  args: { type: "Compliance", state: "warning-60", ticketStatus: "Resolved" },
  play: noEscalate,
};

/* ── Data Governance ──────────────────────────────────────────────────── */

export const DataGovernanceAwaitingReview: Story = {
  name: "Data Governance · Awaiting Review",
  args: { type: "Data Governance", state: "Awaiting Review" },
};

/** Not a banking change: no fraud warning, a plain "Awaiting first review". */
export const DataGovernanceAwaitingReviewStandard: Story = {
  name: "Data Governance · Awaiting Review (standard risk)",
  args: { type: "Data Governance", state: "Awaiting Review — standard risk" },
};

export const DataGovernanceEndorsedByOther: Story = {
  name: "Data Governance · Endorsed — Awaiting 2nd Approval (by someone else)",
  args: { type: "Data Governance", state: "Endorsed — Awaiting 2nd Approval" },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: /final approval/i })).toBeEnabled();
  },
};

/** Four eyes: whoever gave the first review can't also give final approval. */
export const DataGovernanceEndorsedByMe: Story = {
  name: "Data Governance · Endorsed — Awaiting 2nd Approval (by me)",
  args: { type: "Data Governance", state: "Endorsed — Awaiting 2nd Approval", endorsedByMe: true },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("button", { name: /final approval/i })).toBeDisabled();
    await expect(canvas.getByText(/you did the first review/i)).toBeInTheDocument();
  },
};

export const DataGovernanceApproved: Story = {
  name: "Data Governance · Approved",
  args: { type: "Data Governance", state: "Approved" },
};

export const DataGovernanceRejected: Story = {
  name: "Data Governance · Rejected",
  args: { type: "Data Governance", state: "Rejected" },
};

export const DataGovernanceResolved: Story = {
  name: "Data Governance · Resolved (Awaiting Review)",
  args: { type: "Data Governance", state: "Awaiting Review", ticketStatus: "Resolved" },
  play: noEscalate,
};

/* ── Onboarding ───────────────────────────────────────────────────────── */

export const OnboardingPending: Story = {
  name: "Onboarding · Pending",
  args: { type: "Onboarding", state: "Pending" },
};

export const OnboardingOpened: Story = {
  name: "Onboarding · Opened",
  args: { type: "Onboarding", state: "Opened" },
};

export const OnboardingStale: Story = {
  name: "Onboarding · Stale",
  args: { type: "Onboarding", state: "Stale" },
};

export const OnboardingInReview: Story = {
  name: "Onboarding · In Review (all documents valid)",
  args: { type: "Onboarding", state: "In Review — all documents valid" },
};

export const OnboardingInReviewIncomplete: Story = {
  name: "Onboarding · In Review (missing or rejected documents)",
  args: { type: "Onboarding", state: "In Review — missing or rejected documents" },
};

export const OnboardingChangesRequested: Story = {
  name: "Onboarding · Changes Requested",
  args: { type: "Onboarding", state: "Changes Requested" },
};

export const OnboardingContractSent: Story = {
  name: "Onboarding · Contract Sent",
  args: { type: "Onboarding", state: "Contract Sent (Pending Signature)" },
};

export const OnboardingAccepted: Story = {
  name: "Onboarding · Accepted",
  args: { type: "Onboarding", state: "Accepted" },
};

export const OnboardingRejected: Story = {
  name: "Onboarding · Rejected",
  args: { type: "Onboarding", state: "Rejected" },
};

/** The invitation was revoked: no live link, nothing to act on here. */
export const OnboardingDraft: Story = {
  name: "Onboarding · Draft (invitation revoked)",
  args: { type: "Onboarding", state: "Draft" },
};

export const OnboardingResolved: Story = {
  name: "Onboarding · Resolved (In Review, missing documents)",
  args: { type: "Onboarding", state: "In Review — missing or rejected documents", ticketStatus: "Resolved" },
  play: noEscalate,
};

/* ── Contracts ────────────────────────────────────────────────────────── */

export const ContractsRenewalUrgent: Story = {
  name: "Contracts · Renewal Urgent",
  args: { type: "Contracts", state: "Renewal Urgent" },
};

export const ContractsExpiringSoon: Story = {
  name: "Contracts · Expiring Soon",
  args: { type: "Contracts", state: "Expiring Soon" },
};

/** The status lags the deadline: still Expiring Soon, but the decision date has passed. */
export const ContractsExpiringSoonOverdue: Story = {
  name: "Contracts · Expiring Soon (decision overdue)",
  args: { type: "Contracts", state: "Expiring Soon — decision overdue" },
};

export const ContractsRenewalInProgress: Story = {
  name: "Contracts · Renewal in Progress",
  args: { type: "Contracts", state: "Renewal in Progress" },
};

export const ContractsOptedOut: Story = {
  name: "Contracts · Opted Out",
  args: { type: "Contracts", state: "Opted Out" },
};

export const ContractsActive: Story = {
  name: "Contracts · Active",
  args: { type: "Contracts", state: "Active" },
};

export const ContractsResolved: Story = {
  name: "Contracts · Resolved (Renewal Urgent)",
  args: { type: "Contracts", state: "Renewal Urgent", ticketStatus: "Resolved" },
  play: noEscalate,
};

/* ── No record ────────────────────────────────────────────────────────── */

/** The linked document can't be found: the panel says so, shows no other record, and keeps Escalate. */
export const LinkedRecordNotFound: Story = {
  name: "No record · Linked record not found",
  args: { type: "No record", state: "Linked record not found" },
  play: async ({ canvas, userEvent, args }) => {
    await expect(await canvas.findByText(/linked record not found/i)).toBeInTheDocument();
    await expect(canvas.queryByText(/review this item/i)).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: /escalate/i }));
    await expect(args.onResolve).toHaveBeenCalledWith(expect.objectContaining({ id: "t-not-found" }), "Escalate");
  },
};

/** A profile task has no single record; it keeps its own action as the recommendation. */
export const ProfileTask: Story = {
  name: "No record · Profile task",
  args: { type: "No record", state: "Profile task" },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(await canvas.findByRole("button", { name: /^request$/i }));
    await expect(args.onResolve).toHaveBeenCalledWith(expect.objectContaining({ id: "t-profile" }), "Request");
  },
};
