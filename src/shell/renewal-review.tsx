import { DocumentReview } from "@/components/yarowa/document-review";
import { MockDocumentPage } from "@/components/yarowa/mock-document-page";
import { useI18n } from "@/lib/i18n-context";
import type { SupplierDoc } from "@/types";

/**
 * An uploaded renewal in the document review lightbox, opened from the
 * Compliance drawer or a Dashboard ticket. Approve makes the upload the current
 * document; Request update sends it back to the supplier. There is no final
 * Reject here: a renewal can always be resubmitted.
 */
export function RenewalReview({
  doc,
  onClose,
  onDecision,
}: {
  doc: SupplierDoc;
  onClose: () => void;
  onDecision: (decision: "accept" | "reject") => void;
}) {
  const { t } = useI18n();
  const r = doc.renewal;
  if (!r) return null;
  return (
    <DocumentReview
      documents={[
        {
          id: doc.id,
          name: t(doc.documentName),
          status: "pending-review",
          fileUrl: r.fileUrl,
          subtitle: r.fileName,
          facts: [
            { label: t("File"), value: `${r.fileName} · ${r.fileSize}` },
            { label: t("Uploaded"), value: `${r.uploadedBy} · ${r.uploadedAt}` },
            { label: t("Valid until"), value: r.validUntil ?? "—" },
            { label: t("Current version"), value: doc.expiryDate ? t("Valid until {date}", { date: doc.expiryDate }) : "—" },
          ],
          history: doc.history,
          bar: "decide",
          approveLabel: doc.status === "blocked" ? t("Accept & Reactivate Supplier") : t("Accept & Replace"),
          noReject: true,
          standIn: (
            <MockDocumentPage
              documentName={doc.documentName}
              category={doc.documentCategory}
              documentType={doc.documentType}
              issuingInstitution={doc.issuingInstitution}
              expiry={r.validUntil}
            />
          ),
        },
      ]}
      onClose={onClose}
      onDecide={async (_, decision) => {
        onDecision(decision.kind === "approve" ? "accept" : "reject");
        onClose();
        return "";
      }}
    />
  );
}
