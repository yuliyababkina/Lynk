import { DocumentReview, type ReviewDocument } from "@/components/yarowa/document-review";
import type { DocDecision } from "@/lib/document-review";
import { useI18n } from "@/lib/i18n-context";
import { useLynkData } from "@/lib/lynk-data-context";
import { PRINCIPAL_SHORT } from "@/lib/principal";
import type { SupplierDoc } from "@/types";
import { missingReviewId, toReviewDocuments } from "./review-documents";

/** The supplier profile's document review: all of the supplier's documents, decisions as the current user. */
export function ProfileDocumentReview({
  supplierId,
  supplierName,
  trade,
  docs,
  missing,
  initialId,
  returnFocusId,
  onClose,
}: {
  supplierId: string;
  supplierName: string;
  trade: string;
  docs: SupplierDoc[];
  missing: string[];
  initialId: string;
  returnFocusId?: string;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { currentUser, users, decideDocument } = useLynkData();
  const documents = toReviewDocuments(docs, missing, { t, userId: currentUser.id, users, principal: PRINCIPAL_SHORT });

  async function onDecide(item: ReviewDocument, decision: DocDecision) {
    const onFile = docs.find((d) => d.id === item.id);
    const name = missing.find((m) => missingReviewId(m) === item.id);
    const doc: SupplierDoc | undefined =
      onFile ??
      (name
        ? {
            id: `doc-${supplierId}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
            supplierId,
            supplierName,
            trade,
            documentName: name,
            documentCategory: "",
            expiryDate: "",
            daysUntilExpiry: 0,
            status: "upload-requested",
            history: [],
          }
        : undefined);
    if (!doc) throw new Error(t("Document not found."));
    const message = await decideDocument(doc, decision, { missing: !onFile });
    return t(message, { doc: item.name });
  }

  return (
    <DocumentReview
      documents={documents}
      initialId={initialId}
      onClose={onClose}
      onDecide={onDecide}
      returnFocusId={returnFocusId}
    />
  );
}
