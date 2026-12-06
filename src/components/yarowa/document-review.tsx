/**
 * @custom   Full-screen document review: file preview, details, history and a
 *           sticky decision bar (Approve, Request update, Reject with reasons,
 *           four-eyes "Approve · 2 of 2"), with document x of y, ←/→ and
 *           auto-advance to the next document that needs a decision. Also the
 *           plain file preview (no decision bar). Replaces DocumentLightbox,
 *           DocumentViewer and FilePreviewLightbox. shadcn Dialog gives the
 *           modal; the two-pane review layout, the decision flow and the
 *           navigation are ours, and four screens need them, so they cannot
 *           stay a composition inside one screen. Composes Dialog, Badge,
 *           Button, Alert, NativeSelect, Textarea, Input, Label, FactList and
 *           PdfCanvas.
 * @approved Yuliya Babkina, 2026-12-05
 */

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, ExternalLink, FileX, RefreshCw, X } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { FactList, type Fact } from "@/components/yarowa/fact-list";
import { MockDocumentPage } from "@/components/yarowa/mock-document-page";
import { PdfCanvas } from "@/components/yarowa/pdf-canvas";
import {
  REJECT_REASONS,
  UPDATE_REASONS,
  nextToReview,
  type DocDecision,
  type ReviewBar,
} from "@/lib/document-review";
import { docStatusMeta, type DocDisplayStatus } from "@/lib/document-status";
import { useI18n } from "@/lib/i18n-context";
import { cn } from "@/lib/utils";
import { Text } from "@/shared/ui/typography";
import type { ComplianceEvent, DocStatus } from "@/types";

export interface ReviewDocument {
  id: string;
  /** Already translated. */
  name: string;
  /** Shown as a badge in the header; omit for a file that has no status yet. */
  status?: DocDisplayStatus;
  /** The PDF to render; without it the preview shows `standIn` or a mock page. */
  fileUrl?: string;
  /** Shown above the details, e.g. "Q2_insurance.pdf · 1.2 MB". */
  subtitle?: string;
  /** Already translated labels. */
  facts: Fact[];
  history: ComplianceEvent[];
  /** Red callout above the details, e.g. what an expired document means. */
  consequence?: string;
  bar: ReviewBar;
  /** Overrides "Approve", e.g. "Approve · 2 of 2" or "Accept & Replace". */
  approveLabel?: string;
  /** Approve is disabled with this hint, e.g. the viewer gave the first approval. */
  approveBlocked?: string;
  /** Hide "Reject" (a flow where sending back is a request update, e.g. a renewal). */
  noReject?: boolean;
  /** A page to show when there is no PDF (a mock certificate, a picked file). */
  standIn?: ReactNode;
}

type FormMode = "request-update" | "reject" | "request-upload";

const needsDecision = (d: ReviewDocument) => d.bar === "decide" || d.bar === "missing";

export function DocumentReview({
  documents,
  initialId,
  onClose,
  onDecide,
  returnFocusId,
}: {
  documents: ReviewDocument[];
  /** The document to open on; the first one otherwise. */
  initialId?: string;
  onClose: () => void;
  /** Runs a decision; resolves with the confirmation (translated). Omit for a plain preview. */
  onDecide?: (doc: ReviewDocument, decision: DocDecision) => Promise<string>;
  /** Element id that gets focus back when the review closes (the row that opened it). */
  returnFocusId?: string;
}) {
  const { t } = useI18n();
  const [currentId, setCurrentId] = useState(initialId ?? documents[0]?.id);
  const [mode, setMode] = useState<FormMode | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const index = Math.max(
    0,
    documents.findIndex((d) => d.id === currentId)
  );
  const doc = documents[index];
  const reviewing = Boolean(onDecide);
  const needCount = documents.filter(needsDecision).length;
  const many = documents.length > 1;

  const go = (step: number) => {
    if (!many) return;
    const n = documents.length;
    setCurrentId(documents[(index + step + n) % n].id);
    setMode(null);
    setMessage(null);
  };

  // ←/→ move between documents, unless the decision form or a field has focus.
  useEffect(() => {
    if (!many) return;
    const onKey = (e: KeyboardEvent) => {
      if (mode || e.altKey || e.ctrlKey || e.metaKey) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function run(decision: DocDecision) {
    if (!onDecide || !doc) return;
    const done = await onDecide(doc, decision);
    // Auto-advance from the list as it was before the decision: the decided
    // document is skipped, the next one that still needs a decision opens.
    const next = nextToReview(documents, index, needsDecision);
    setMode(null);
    if (next >= 0) {
      setCurrentId(documents[next].id);
      setMessage(t("{done} Next: {doc}.", { done, doc: documents[next].name }));
    } else {
      setMessage(t("{done} All documents are reviewed.", { done }));
    }
  }

  if (!doc) return null;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="grid h-[calc(100dvh-2rem)] max-w-[calc(100vw-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-[calc(100vw-2rem)]"
        onCloseAutoFocus={(e) => {
          if (!returnFocusId) return;
          const row = document.getElementById(returnFocusId);
          if (row) {
            e.preventDefault();
            row.focus();
          }
        }}
      >
        {/* Header: name, status, position, navigation */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-2.5">
          <DialogTitle className="min-w-0 truncate">{doc.name}</DialogTitle>
          {doc.status && <StatusBadge status={doc.status} />}
          <DialogDescription className="text-xs">
            {many
                ? reviewing
                  ? t("Document {n} of {total} · {count} need review", { n: index + 1, total: documents.length, count: needCount })
                  : t("Document {n} of {total}", { n: index + 1, total: documents.length })
                : (doc.subtitle ?? t("Document preview"))}
          </DialogDescription>
          <div className="ml-auto flex items-center gap-1.5">
            {many && (
              <>
                <Button variant="outline" size="icon-sm" aria-label={t("Previous document")} onClick={() => go(-1)}>
                  <ChevronLeft />
                </Button>
                <Button variant="outline" size="icon-sm" aria-label={t("Next document")} onClick={() => go(1)}>
                  <ChevronRight />
                </Button>
              </>
            )}
            {doc.fileUrl && (
              <a
                href={doc.fileUrl}
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ExternalLink /> {t("Open in new tab")}
              </a>
            )}
            <Button variant="ghost" size="icon-sm" aria-label={t("Close")} onClick={onClose}>
              <X />
            </Button>
          </div>
        </div>

        {/* Body: preview | details + decision */}
        <div
          className={cn(
            "grid min-h-0 overflow-auto lg:overflow-hidden",
            reviewing ? "lg:grid-cols-[minmax(0,1fr)_400px]" : "grid-cols-1"
          )}
        >
          <Preview doc={doc} onRequestUpload={reviewing && doc.bar === "missing" ? () => setMode("request-upload") : undefined} />

          {reviewing && (
            <div className="flex min-h-0 flex-col border-t border-border lg:border-t-0 lg:border-l">
              <div className="grid flex-1 content-start gap-5 overflow-auto p-4">
                {doc.consequence && (
                  <Alert variant="destructive">
                    <AlertTriangle />
                    <AlertDescription>{doc.consequence}</AlertDescription>
                  </Alert>
                )}
                {message && (
                  <Alert role="status">
                    <Check />
                    <AlertDescription>{message}</AlertDescription>
                  </Alert>
                )}
                <section className="grid gap-2">
                  <Text variant="eyebrow" as="div" role="heading" aria-level={3}>
                    {t("Details")}
                  </Text>
                  <FactList facts={doc.facts} />
                </section>
                <section className="grid gap-2">
                  <Text variant="eyebrow" as="div" role="heading" aria-level={3}>
                    {t("History")}
                  </Text>
                  <History events={doc.history} />
                </section>
              </div>
              <div className="grid gap-3 border-t border-border bg-background p-4">
                {mode ? (
                  <DecisionForm key={`${doc.id}-${mode}`} mode={mode} onCancel={() => setMode(null)} onSubmit={run} />
                ) : (
                  <DecisionBar doc={doc} onMode={setMode} onApprove={() => run({ kind: "approve" })} />
                )}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function statusMeta(status: DocDisplayStatus) {
  return docStatusMeta(status === "missing" ? undefined : (status as DocStatus));
}

function StatusBadge({ status }: { status: DocDisplayStatus }) {
  const { t } = useI18n();
  const meta = statusMeta(status);
  return <Badge variant={meta.variant}>{t(meta.label)}</Badge>;
}

/**
 * Full-size look at one file, no decision: a stored PDF, a file the supplier
 * picked but has not submitted, or a stand-in page passed as children.
 */
export function FilePreview({
  fileUrl,
  fileName,
  fileSize,
  children,
  onClose,
}: {
  fileUrl?: string;
  fileName: string;
  fileSize?: string;
  children?: ReactNode;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <DocumentReview
      documents={[
        {
          id: "file",
          name: fileName,
          fileUrl,
          subtitle: fileSize ? t("{size} · not submitted yet", { size: fileSize }) : undefined,
          facts: [],
          history: [],
          bar: "none",
          standIn: children,
        },
      ]}
      onClose={onClose}
    />
  );
}

function Preview({ doc, onRequestUpload }: { doc: ReviewDocument; onRequestUpload?: () => void }) {
  const { t } = useI18n();
  if (doc.status === "missing") {
    return (
      <div className="grid min-h-[320px] place-items-center bg-muted p-6">
        <div className="grid justify-items-center gap-3 rounded-lg border border-dashed border-border bg-background p-8 text-center">
          <FileX className="size-6 text-muted-foreground" aria-hidden="true" />
          <Text variant="muted">{t("No file uploaded yet.")}</Text>
          {onRequestUpload && (
            <Button size="sm" onClick={onRequestUpload}>
              {t("Request upload")}
            </Button>
          )}
        </div>
      </div>
    );
  }
  if (doc.fileUrl) return <PdfCanvas fileUrl={doc.fileUrl} className="min-h-[60dvh] bg-muted lg:min-h-0" />;
  return (
    <div className="min-h-0 overflow-auto bg-muted p-6">
      {doc.standIn ?? <MockDocumentPage documentName={doc.name} />}
    </div>
  );
}

function History({ events }: { events: ComplianceEvent[] }) {
  const { t } = useI18n();
  if (events.length === 0) return <Text variant="small">{t("No history yet.")}</Text>;
  return (
    <ol className="grid gap-3 border-l border-border pl-4">
      {events
        .slice()
        .reverse()
        .map((e, i) => (
          <li key={`${e.date}-${i}`} className="relative">
            <span className="absolute top-1.5 -left-[21px] size-2 rounded-full bg-border" aria-hidden="true" />
            <Text as="div">{t(e.event)}</Text>
            {(e.reason || e.comment) && (
              <Text as="div" variant="small">
                {[e.reason && t(e.reason), e.comment && `“${e.comment}”`].filter(Boolean).join(" · ")}
              </Text>
            )}
            <Text as="div" variant="small">
              {e.date} · {e.actor}
            </Text>
          </li>
        ))}
    </ol>
  );
}

function DecisionBar({
  doc,
  onMode,
  onApprove,
}: {
  doc: ReviewDocument;
  onMode: (mode: FormMode) => void;
  onApprove: () => Promise<void>;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);

  switch (doc.bar) {
    case "approved":
      return (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Text variant="muted" as="span" className="inline-flex items-center gap-1.5">
            <Check className="size-4 text-success" aria-hidden="true" /> {t("Approved. No decision needed.")}
          </Text>
          <Button variant="outline" onClick={() => onMode("request-update")}>
            <RefreshCw /> {t("Request update")}
          </Button>
        </div>
      );
    case "missing":
      return (
        <div className="flex justify-end">
          <Button onClick={() => onMode("request-upload")}>{t("Request upload")}</Button>
        </div>
      );
    case "waiting":
      return (
        <Text variant="muted">
          {t("{status}. Waiting for the supplier.", { status: t(statusMeta(doc.status ?? "missing").label) })}
        </Text>
      );
    case "none":
      return null;
    case "decide":
      return (
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {doc.noReject ? (
              <span />
            ) : (
              <Button variant="destructive" onClick={() => onMode("reject")}>
                {t("Reject")}
              </Button>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => onMode("request-update")}>
                {t("Request update")}
              </Button>
              <Button
                variant="success"
                disabled={busy || Boolean(doc.approveBlocked)}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onApprove();
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Check /> {doc.approveLabel ?? t("Approve")}
              </Button>
            </div>
          </div>
          {doc.approveBlocked && <Text variant="small">{doc.approveBlocked}</Text>}
        </div>
      );
  }
}

function DecisionForm({
  mode,
  onCancel,
  onSubmit,
}: {
  mode: FormMode;
  onCancel: () => void;
  onSubmit: (decision: DocDecision) => Promise<void>;
}) {
  const { t } = useI18n();
  const [reason, setReason] = useState("");
  const [text, setText] = useState("");
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reasons = useMemo(() => (mode === "reject" ? REJECT_REASONS : mode === "request-update" ? UPDATE_REASONS : []), [mode]);
  const needsReason = reasons.length > 0;
  const title = mode === "reject" ? t("Reject document") : mode === "request-upload" ? t("Request upload") : t("Request update");

  async function submit() {
    const decision: DocDecision =
      mode === "reject"
        ? { kind: "reject", reason, comment: text.trim() || undefined }
        : mode === "request-update"
          ? { kind: "request-update", reason, message: text.trim() || undefined, due: due || undefined }
          : { kind: "request-upload", message: text.trim() || undefined, due: due || undefined };
    setBusy(true);
    setError(null);
    try {
      await onSubmit(decision);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Saving failed."));
      setBusy(false);
    }
  }

  return (
    <form
      className="grid gap-3"
      aria-label={title}
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && (!needsReason || reason)) void submit();
      }}
    >
      <Text variant="label" as="div">
        {title}
      </Text>
      {needsReason && (
        <div className="grid gap-1.5">
          <Label htmlFor="review-reason">
            {t("Reason")} <span className="text-destructive">*</span>
          </Label>
          <NativeSelect
            id="review-reason"
            className="w-full"
            value={reason}
            autoFocus
            required
            onChange={(e) => setReason(e.target.value)}
          >
            <NativeSelectOption value="">{t("Select a reason")}</NativeSelectOption>
            {reasons.map((r) => (
              <NativeSelectOption key={r} value={r}>
                {t(r)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor="review-text">{mode === "reject" ? t("Comment") : t("Message to the supplier")}</Label>
        <Textarea id="review-text" rows={2} value={text} autoFocus={!needsReason} onChange={(e) => setText(e.target.value)} />
      </div>
      {mode === "reject" ? (
        <Text variant="small">{t("Final. The supplier cannot resubmit this file and is informed with the reason.")}</Text>
      ) : (
        <div className="grid gap-1.5">
          <Label htmlFor="review-due">{t("Due date (optional)")}</Label>
          <Input id="review-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
      )}
      {error && <Text variant="small" className="text-destructive">{error}</Text>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("Cancel")}
        </Button>
        <Button type="submit" variant={mode === "reject" ? "danger" : "default"} disabled={busy || (needsReason && !reason)}>
          {mode === "reject" ? t("Reject") : t("Send request")}
        </Button>
      </div>
    </form>
  );
}
