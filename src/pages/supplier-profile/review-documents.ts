import type { ReviewDocument } from "@/components/yarowa/document-review";
import { approvalStep, reviewBar } from "@/lib/document-review";
import { formatProfileDate } from "@/lib/profile-i18n";
import type { SupplierDoc, User } from "@/types";

/** Review id of a required document that is not on file. */
export const missingReviewId = (name: string) => `missing:${name}`;

const fileNameOf = (url?: string) => (url ? decodeURIComponent(url.split("/").pop() ?? "") : "");

type T = (key: string, vars?: Record<string, string | number>) => string;

/**
 * The profile's documents as the review lightbox shows them, in table order:
 * documents on file, then required documents that are missing.
 */
export function toReviewDocuments(
  docs: SupplierDoc[],
  missing: string[],
  ctx: { t: T; userId: string; users: User[]; principal: string }
): ReviewDocument[] {
  const { t, userId, users, principal } = ctx;
  const requirement = t("Required by {principal}", { principal });
  const onFile = docs.map((d): ReviewDocument => {
    const step = approvalStep(d, userId);
    const firstBy = d.firstApprovedBy ? (users.find((u) => u.id === d.firstApprovedBy)?.name ?? d.firstApprovedBy) : null;
    const expired = d.status === "blocked";
    return {
      id: d.id,
      name: t(d.documentName),
      status: d.status,
      fileUrl: d.fileUrl,
      facts: [
        { label: t("Category"), value: d.documentCategory ? t(d.documentCategory) : "—" },
        {
          label: t("Valid until"),
          value: d.doesNotExpire ? t("No expiry") : d.expiryDate || "—",
          tone: expired ? "danger" : undefined,
        },
        { label: t("File"), value: fileNameOf(d.fileUrl) || "—" },
        {
          label: t("Uploaded"),
          value: d.uploadedBy
            ? [d.uploadedBy, d.uploadedAt && formatProfileDate(d.uploadedAt.slice(0, 10))].filter(Boolean).join(" · ")
            : "—",
        },
        { label: t("Check result"), value: d.checkResult ? t(d.checkResult) : "—" },
        ...(step.fourEyes
          ? [{ label: t("Four-eyes"), value: firstBy ? t("First approval by {name}", { name: firstBy }) : t("Two approvals needed") }]
          : []),
        { label: t("Requirement"), value: requirement },
      ],
      history: d.history,
      consequence: expired
        ? /liability/i.test(d.documentName)
          ? t("Expired on {date}. The supplier is blocked automatically until a valid document is approved.", { date: d.expiryDate })
          : t("Expired on {date}. Requirement not met; counts against compliance.", { date: d.expiryDate })
        : undefined,
      bar: reviewBar(d.status),
      approveLabel: step.fourEyes ? t("Approve · {n} of 2", { n: step.step }) : undefined,
      approveBlocked: step.blockedBySelf ? t("You gave the first approval. A second person has to approve.") : undefined,
    };
  });
  const absent = missing.map(
    (name): ReviewDocument => ({
      id: missingReviewId(name),
      name: t(name),
      status: "missing",
      facts: [
        { label: t("Category"), value: "—" },
        { label: t("Requirement"), value: requirement },
      ],
      history: [],
      bar: "missing",
    })
  );
  return [...onFile, ...absent];
}
