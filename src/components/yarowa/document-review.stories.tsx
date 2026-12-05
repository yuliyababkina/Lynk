import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, within } from "storybook/test";
import { reviewBar, type DocDecision } from "@/lib/document-review";
import type { DocDisplayStatus } from "@/lib/document-status";
import { DocumentReview, FilePreview, type ReviewDocument } from "./document-review";

const PDF = "/samples/sample-document.pdf";

const facts = (category: string, until: string): ReviewDocument["facts"] => [
  { label: "Category", value: category },
  { label: "Valid until", value: until },
  { label: "Uploaded", value: "Laura Heinz · 28 Nov 2026" },
  { label: "Requirement", value: "Required by Urban Habitat" },
];

const doc = (id: string, name: string, status: DocDisplayStatus, extra: Partial<ReviewDocument> = {}): ReviewDocument => ({
  id,
  name,
  status,
  fileUrl: status === "missing" ? undefined : PDF,
  facts: facts("Compliance", "30 Sep 2027"),
  history: [
    { date: "02 Feb 2026", event: "Document uploaded by supplier", actor: "Jonas Bauer" },
    { date: "05 Feb 2026", event: "Update requested", actor: "Sabine Müller", reason: "Unreadable or incomplete", comment: "Smelter list is incomplete." },
    { date: "28 Nov 2026", event: "Resubmitted by supplier", actor: "Laura Heinz" },
  ],
  bar: reviewBar(status),
  ...extra,
});

const DOCS: ReviewDocument[] = [
  doc("conflict", "Conflict Minerals Declaration", "pending-review"),
  doc("bank", "Bank confirmation", "pending-review", { approveLabel: "Approve · 2 of 2", facts: facts("Finance", "No expiry") }),
  doc("liability", "Public Liability Insurance", "blocked", {
    consequence: "Expired on 30 Nov 2026. The supplier is blocked automatically until a valid document is approved.",
  }),
  doc("coc", "Code of Conduct", "valid"),
  doc("vat", "VAT Registration Certificate", "missing", { facts: [{ label: "Requirement", value: "Required by Urban Habitat" }], history: [] }),
];

const NEXT_STATUS: Record<DocDecision["kind"], DocDisplayStatus> = {
  approve: "valid",
  "request-update": "rejected-resubmit",
  reject: "rejected",
  "request-upload": "upload-requested",
};

/** Keeps the documents in state, so a decision changes the status and the review advances. */
function Stateful({ documents, initialId, onDecide }: { documents: ReviewDocument[]; initialId?: string; onDecide: (d: DocDecision) => void }) {
  const [docs, setDocs] = useState(documents);
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <DocumentReview
      documents={docs}
      initialId={initialId}
      onClose={() => setOpen(false)}
      onDecide={async (item, decision) => {
        onDecide(decision);
        const status = NEXT_STATUS[decision.kind];
        setDocs((all) => all.map((d) => (d.id === item.id ? { ...d, status, bar: reviewBar(status), approveLabel: undefined } : d)));
        return `${item.name}: ${decision.kind}.`;
      }}
    />
  );
}

const meta = {
  title: "Custom/Document Review",
  component: Stateful,
  tags: ["ai-generated"],
  parameters: { layout: "fullscreen" },
  args: { documents: DOCS, onDecide: fn() },
} satisfies Meta<typeof Stateful>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A document in review: Reject, Request update, Approve. Approving advances to the next document that needs a decision. */
export const Review: Story = {
  play: async ({ args }) => {
    const body = within(document.body);
    await expect(await body.findByText("Document 1 of 5 · 4 need review")).toBeInTheDocument();
    body.getByRole("button", { name: "Approve" }).click();
    await expect(await body.findByText(/Next: Bank confirmation/)).toBeInTheDocument();
    await expect(args.onDecide).toHaveBeenCalledWith({ kind: "approve" });
  },
};

/** Four-eyes: the first approval is given, this one completes it. */
export const FourEyesSecondApproval: Story = { args: { initialId: "bank" } };

/** The viewer gave the first approval, so Approve is disabled for them. */
export const FourEyesBlockedForFirstApprover: Story = {
  args: {
    documents: [
      doc("bank", "Bank confirmation", "pending-review", {
        approveLabel: "Approve · 2 of 2",
        approveBlocked: "You gave the first approval. A second person has to approve.",
      }),
    ],
  },
};

/** Expired: the consequence callout sits above the details. */
export const Expired: Story = { args: { initialId: "liability" } };

/** Approved: no decision needed, an update can still be requested. */
export const Approved: Story = { args: { initialId: "coc" } };

/** Missing: no file, the decision is Request upload. */
export const Missing: Story = { args: { initialId: "vat" } };

/** Sent back: the supplier has the next move, no actions. */
export const WaitingForSupplier: Story = {
  args: { documents: [doc("conflict", "Conflict Minerals Declaration", "rejected-resubmit")] },
};

/** A renewal: Accept & Replace or Request update, no final Reject. */
export const Renewal: Story = {
  args: {
    documents: [doc("iso", "ISO 9001 Certificate", "pending-review", { approveLabel: "Accept & Replace", noReject: true })],
  },
};

/** The plain file preview: no status, no decision bar. */
export const PlainPreview: Story = {
  render: () => <FilePreview fileName="Q2_liability_insurance.pdf" fileSize="1.2 MB" fileUrl={PDF} onClose={fn()} />,
};
