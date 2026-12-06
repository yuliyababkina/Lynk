import { describe, expect, it } from "vitest";
import { portalBanner, portalStatus } from "./portal-status";
import { PORTAL_RELATION_COLUMNS, mapPortalRelation } from "./db";
import type { PortalSupplierRelation } from "../types";

const TODAY = "2026-12-06";
const rel = (over: Partial<PortalSupplierRelation> = {}) => ({
  stage: "supplier" as const,
  status: "Approved" as const,
  statusUntil: null,
  statusReasonCategory: null,
  statusAutomatic: false,
  blockedCompanies: [],
  ...over,
});

describe("portalStatus", () => {
  it("manual block: badge, reason category, chat", () => {
    const s = portalStatus(rel({ status: "Blocked", statusReasonCategory: "Quality issues" }), "Urban Habitat", TODAY);
    expect(s.kind).toBe("blocked");
    expect(s.badge.key).toBe("Blocked");
    expect(s.lines).toEqual([
      { key: "No new orders from {principal}. Reason: {reason}. Contact them for details.", vars: { principal: "Urban Habitat", reason: "Quality issues" } },
    ]);
    expect(s.action).toBe("chat");
  });

  it("automatic block: names the document and offers the upload", () => {
    const s = portalStatus(rel({ status: "Blocked", statusAutomatic: true, statusReasonCategory: "Missing document" }), "Urban Habitat", TODAY, "Public Liability Insurance");
    expect(s.kind).toBe("blocked-auto");
    expect(s.lines[0].vars).toEqual({ doc: "Public Liability Insurance" });
    expect(s.action).toBe("upload");
  });

  it("automatic block without a known document still explains the fix", () => {
    const s = portalStatus(rel({ status: "Blocked", statusAutomatic: true }), "Urban Habitat", TODAY);
    expect(s.lines[0].key).toMatch(/A required document is missing/);
  });

  it("inactive: paused until the date, with the reason", () => {
    const s = portalStatus(rel({ status: "Inactive", statusUntil: "2027-03-01", statusReasonCategory: "Company holidays" }), "Urban Habitat", TODAY);
    expect(s.kind).toBe("inactive");
    expect(s.badge).toEqual({ key: "Paused until {date}", vars: { date: "2027-03-01" } });
    expect(s.lines[0].vars).toEqual({ reason: "Company holidays", date: "2027-03-01" });
  });

  it("an inactive period that has ended reads as active", () => {
    expect(portalStatus(rel({ status: "Inactive", statusUntil: "2026-12-01" }), "Urban Habitat", TODAY).kind).toBe("active");
  });

  it("blocked for one group company: active, one line per company", () => {
    const s = portalStatus(rel({ blockedCompanies: [{ name: "Urban Habitat Hotels GmbH", reasonCategory: "Quality issues" }] }), "Urban Habitat", TODAY);
    expect(s.kind).toBe("partial");
    expect(s.badge.key).toBe("Active");
    expect(s.lines).toEqual([{ key: "Blocked for {company} · {reason}", vars: { company: "Urban Habitat Hotels GmbH", reason: "Quality issues" } }]);
  });

  it("prospect: onboarding in progress", () => {
    expect(portalStatus(rel({ stage: "prospect" }), "Urban Habitat", TODAY).kind).toBe("onboarding");
  });

  it("all good: active, no text", () => {
    const s = portalStatus(rel(), "Urban Habitat", TODAY);
    expect(s.kind).toBe("active");
    expect(s.lines).toEqual([]);
  });

  it("never puts anything but category, dates, names and the document into the text", () => {
    const s = portalStatus(rel({ status: "Blocked", statusReasonCategory: "Quality issues" }), "Urban Habitat", TODAY);
    const allowed = new Set(["principal", "reason", "doc", "date", "company"]);
    for (const line of s.lines) for (const key of Object.keys(line.vars ?? {})) expect(allowed.has(key)).toBe(true);
  });
});

describe("portalBanner", () => {
  const active = { principal: "A", status: portalStatus(rel(), "A", TODAY) };
  const paused = { principal: "B", status: portalStatus(rel({ status: "Inactive", statusUntil: "2027-01-06" }), "B", TODAY) };
  const blocked = { principal: "C", status: portalStatus(rel({ status: "Blocked" }), "C", TODAY) };
  it("is empty when all is well", () => {
    expect(portalBanner([active])).toBeNull();
  });
  it("puts the worst first and takes its tone", () => {
    const b = portalBanner([active, paused, blocked]);
    expect(b?.tone).toBe("critical");
    expect(b?.items.map((i) => i.principal)).toEqual(["C", "B"]);
  });
});

describe("portal never selects internal fields", () => {
  const INTERNAL = [
    "status_reason",
    "status_comment",
    "status_changed_by",
    "status_changed_at",
    "owner_user_id",
    "internal_note",
    "group_companies",
    "business_partner_no",
    "role",
    "segmentation",
    "premium",
    "id_no_2",
    "team_code",
    "sepa_mandates",
    "additional_fields",
    "erp_sync_status",
  ];
  const columns = PORTAL_RELATION_COLUMNS.split(",").map((c) => c.trim());

  it("lists columns explicitly, never *", () => {
    expect(columns).not.toContain("*");
  });
  it("leaves out every internal column", () => {
    for (const c of INTERNAL) expect(columns).not.toContain(c);
  });
  it("maps a portal row without inventing internal fields", () => {
    const mapped = mapPortalRelation({
      id: "r",
      principal_id: "p",
      supplier_id: "s",
      stage: "supplier",
      status: "Blocked",
      pending_count: 0,
      changes_requested_count: 0,
      status_reason_category: "Quality issues",
      status_automatic: false,
      blocked_companies: [],
    });
    expect(Object.keys(mapped)).not.toContain("statusReason");
    expect(Object.keys(mapped)).not.toContain("statusComment");
    expect(mapped.statusReasonCategory).toBe("Quality issues");
  });
});
