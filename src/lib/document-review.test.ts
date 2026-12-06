import { describe, expect, it } from "vitest";
import { approvalStep, decide, historyDate, nextToReview, reviewBar } from "./document-review";
import { translateActivityAction } from "./profile-i18n";
import type { SupplierDoc } from "../types";

const NOW = new Date("2026-12-05T10:00:00Z");
const SABINE = { id: "u-sabine-mueller", name: "Sabine Müller" };
const JONAS = { id: "u-jonas-becker", name: "Jonas Becker" };

const doc = (over: Partial<SupplierDoc> = {}): SupplierDoc => ({
  id: "doc-002",
  supplierId: "bauparts",
  supplierName: "BauParts GmbH",
  trade: "Construction",
  documentName: "Conflict Minerals Declaration",
  documentCategory: "Compliance",
  expiryDate: "30 Sep 2027",
  daysUntilExpiry: 301,
  status: "pending-review",
  history: [{ date: "28 Nov 2026", event: "Resubmitted by supplier", actor: "Laura Heinz" }],
  ...over,
});

describe("reviewBar", () => {
  it("offers a decision for documents in review, expiring or expired", () => {
    for (const s of ["pending-review", "warning-30", "warning-60", "blocked"] as const) expect(reviewBar(s)).toBe("decide");
  });
  it("waits for the supplier after a request or a final reject", () => {
    for (const s of ["rejected-resubmit", "rejected", "upload-requested"] as const) expect(reviewBar(s)).toBe("waiting");
  });
  it("shows approved and missing documents their own bar", () => {
    expect(reviewBar("valid")).toBe("approved");
    expect(reviewBar("missing")).toBe("missing");
  });
});

describe("approvalStep", () => {
  it("is a single approval without four-eyes", () => {
    expect(approvalStep(doc(), SABINE.id)).toEqual({ step: 1, fourEyes: false, blockedBySelf: false });
  });
  it("is the second of two after someone else's first approval", () => {
    const d = doc({ requiresFourEyes: true, firstApprovedBy: JONAS.id });
    expect(approvalStep(d, SABINE.id)).toEqual({ step: 2, fourEyes: true, blockedBySelf: false });
  });
  it("blocks the first approver from giving the second approval", () => {
    const d = doc({ requiresFourEyes: true, firstApprovedBy: JONAS.id });
    expect(approvalStep(d, JONAS.id).blockedBySelf).toBe(true);
  });
});

describe("decide", () => {
  it("approves a document and logs it", () => {
    const out = decide(doc(), { kind: "approve" }, SABINE, NOW);
    expect(out.patch.status).toBe("valid");
    expect(out.patch.checkResult).toBe("Manual review passed");
    expect(out.patch.history[out.patch.history.length - 1]).toEqual({ date: "05 Dec 2026", actor: "Sabine Müller", event: "Approved", type: "approved" });
    expect(out.activity).toEqual({ action: "Document approved: Conflict Minerals Declaration", detail: null, tone: "success", kind: "document" });
    expect(out.completesDataChange).toBe(false);
  });

  it("keeps a four-eyes document in review after the first approval", () => {
    const out = decide(doc({ requiresFourEyes: true }), { kind: "approve" }, JONAS, NOW);
    expect(out.patch.status).toBe("pending-review");
    expect(out.patch.firstApprovedBy).toBe(JONAS.id);
    expect(out.patch.firstApprovedAt).toBe(NOW.toISOString());
    expect(out.message).toBe("{doc}: first approval saved, waiting for a second person.");
  });

  it("completes four-eyes with a second person and approves the data change it backs", () => {
    const d = doc({ requiresFourEyes: true, firstApprovedBy: JONAS.id, dataChangeId: "dgr-1" });
    const out = decide(d, { kind: "approve" }, SABINE, NOW);
    expect(out.patch.status).toBe("valid");
    expect(out.patch.checkResult).toBe("Four-eyes approval complete");
    expect(out.patch.firstApprovedBy).toBe(JONAS.id);
    expect(out.completesDataChange).toBe(true);
  });

  it("refuses the second approval from the first approver", () => {
    const d = doc({ requiresFourEyes: true, firstApprovedBy: JONAS.id });
    expect(() => decide(d, { kind: "approve" }, JONAS, NOW)).toThrow();
  });

  it("requests an update with the reason and the message for the supplier", () => {
    const out = decide(doc(), { kind: "request-update", reason: "Wrong document type", message: "Please send the 2026 version." }, SABINE, NOW);
    expect(out.patch.status).toBe("rejected-resubmit");
    expect(out.patch.history[out.patch.history.length - 1]).toMatchObject({
      event: "Update requested",
      type: "update-requested",
      reason: "Wrong document type",
      comment: "Please send the 2026 version.",
    });
    expect(out.activity).toMatchObject({ action: "Update requested for Conflict Minerals Declaration", detail: "Wrong document type", tone: "warning" });
  });

  it("rejects for good with a reason", () => {
    const out = decide(doc({ requiresFourEyes: true, firstApprovedBy: JONAS.id }), { kind: "reject", reason: "Forged or manipulated" }, SABINE, NOW);
    expect(out.patch.status).toBe("rejected");
    expect(out.patch.checkResult).toBe("Rejected: Forged or manipulated");
    // A reject clears a pending first approval.
    expect(out.patch.firstApprovedBy).toBeUndefined();
    expect(out.activity.tone).toBe("critical");
  });

  it("needs a reason to request an update or reject", () => {
    expect(() => decide(doc(), { kind: "request-update", reason: "" }, SABINE, NOW)).toThrow();
    expect(() => decide(doc(), { kind: "reject", reason: "" }, SABINE, NOW)).toThrow();
  });

  it("requests the upload of a missing document", () => {
    const out = decide(doc({ status: "upload-requested", history: [] }), { kind: "request-upload" }, SABINE, NOW);
    expect(out.patch.status).toBe("upload-requested");
    expect(out.patch.history).toHaveLength(1);
    expect(out.activity.action).toBe("Upload requested for Conflict Minerals Declaration");
  });

  it("writes activity actions the profile translates as templates", () => {
    const t = (key: string, vars?: Record<string, string | number>) => `${key}|${JSON.stringify(vars ?? {})}`;
    expect(translateActivityAction("Document approved: ISO 9001 Certificate", t)).toBe('Document approved: {doc}|{"doc":"ISO 9001 Certificate"}');
    // A fixed action that happens to end in "approved" is not caught by the template.
    expect(translateActivityAction("New payout account approved", t)).toBe("New payout account approved|{}");
  });
});

describe("nextToReview (auto-advance)", () => {
  const needs = (s: string) => s === "review";
  it("moves to the next document that needs a decision", () => {
    expect(nextToReview(["review", "ok", "review"], 0, needs)).toBe(2);
  });
  it("wraps around to the start", () => {
    expect(nextToReview(["review", "ok", "review"], 2, needs)).toBe(0);
  });
  it("never returns the document just decided", () => {
    expect(nextToReview(["ok", "review", "ok"], 1, needs)).toBe(-1);
  });
  it("returns -1 when everything is reviewed", () => {
    expect(nextToReview(["ok", "ok"], 0, needs)).toBe(-1);
  });
});

describe("historyDate", () => {
  it("uses the seeded history format", () => {
    expect(historyDate(new Date("2026-02-05T12:00:00Z"))).toBe("05 Feb 2026");
  });
});
