import { describe, expect, it } from "vitest";
import { buildTimeline, canEditNote, groupKey, monthLabel } from "./activity-timeline";
import { toActivityTone } from "./db";
import type { ActivityEntry, SupplierNote } from "../types";

const NOW = new Date(2026, 11, 6, 15, 0); // 6 Dec 2026, 15:00 local

const entry = (id: string, occurredAt: Date, kind: ActivityEntry["kind"], tone: ActivityEntry["tone"] = "low"): ActivityEntry => ({
  id,
  supplierId: "bauparts",
  occurredAt: occurredAt.toISOString(),
  actor: "Sabine Müller",
  action: `Action ${id}`,
  detail: null,
  tone,
  principalId: "principal_urban_habitat",
  kind,
});

const note = (id: string, createdAt: Date, over: Partial<SupplierNote> = {}): SupplierNote => ({
  id,
  relationId: "rel:principal_urban_habitat:bauparts",
  authorUserId: "u-sabine-mueller",
  authorName: "Sabine Müller",
  body: `Note ${id}`,
  pinned: false,
  attachments: [],
  createdAt: createdAt.toISOString(),
  updatedAt: createdAt.toISOString(),
  ...over,
});

const ENTRIES = [
  entry("today", new Date(2026, 11, 6, 9, 14), "data", "warning"),
  entry("yesterday", new Date(2026, 11, 5, 15, 30), "document"),
  entry("sep", new Date(2026, 8, 14, 11, 0), "status", "critical"),
  entry("old-system", new Date(2026, 8, 2, 8, 0), "system"),
];
const NOTES = [
  note("pinned-old", new Date(2026, 9, 15, 10, 0), { pinned: true }),
  note("pinned-new", new Date(2026, 10, 2, 9, 0), { pinned: true }),
  note("audit", new Date(2026, 5, 30, 16, 0)),
  note("sep-note", new Date(2026, 8, 12, 14, 30), { authorUserId: null, authorName: "Lukas Hoffmann" }),
];

describe("groupKey", () => {
  it("groups by Today, Yesterday, then month and year", () => {
    expect(groupKey(new Date(2026, 11, 6, 0, 5).toISOString(), NOW)).toBe("today");
    expect(groupKey(new Date(2026, 11, 5, 23, 59).toISOString(), NOW)).toBe("yesterday");
    expect(groupKey(new Date(2026, 11, 4).toISOString(), NOW)).toBe("2026-12");
    expect(groupKey(new Date(2025, 11, 31).toISOString(), NOW)).toBe("2025-12");
  });
});

describe("buildTimeline", () => {
  it("merges activity and notes, newest first, grouped", () => {
    const { groups } = buildTimeline(ENTRIES, NOTES, "all", NOW);
    expect(groups.map((g) => g.key)).toEqual(["today", "yesterday", "2026-09", "2026-06"]);
    expect(groups[2].items.map((i) => i.id)).toEqual(["a:sep", "n:sep-note", "a:old-system"]);
    expect(groups[3].items.map((i) => i.id)).toEqual(["n:audit"]);
  });

  it("puts pinned notes on top, newest first, and not again below", () => {
    const { pinned, groups } = buildTimeline(ENTRIES, NOTES, "all", NOW);
    expect(pinned.map((n) => n.id)).toEqual(["pinned-new", "pinned-old"]);
    const ids = groups.flatMap((g) => g.items.map((i) => i.id));
    expect(ids).not.toContain("n:pinned-new");
    expect(ids).not.toContain("n:pinned-old");
  });

  it("filters to notes only", () => {
    const { pinned, groups } = buildTimeline(ENTRIES, NOTES, "notes", NOW);
    expect(pinned).toHaveLength(2);
    expect(groups.flatMap((g) => g.items).every((i) => i.type === "note")).toBe(true);
  });

  it("filters activity by kind and hides notes, pinned ones too", () => {
    for (const [filter, id] of [
      ["status", "a:sep"],
      ["document", "a:yesterday"],
      ["data", "a:today"],
    ] as const) {
      const { pinned, groups } = buildTimeline(ENTRIES, NOTES, filter, NOW);
      expect(pinned).toHaveLength(0);
      expect(groups.flatMap((g) => g.items.map((i) => i.id))).toEqual([id]);
    }
  });

  it("shows system activity only under All", () => {
    const all = buildTimeline(ENTRIES, NOTES, "all", NOW).groups.flatMap((g) => g.items.map((i) => i.id));
    expect(all).toContain("a:old-system");
  });
});

describe("canEditNote (author only)", () => {
  it("lets the author edit and delete", () => {
    expect(canEditNote(note("x", NOW), "u-sabine-mueller")).toBe(true);
  });
  it("does not let anyone else", () => {
    expect(canEditNote(note("x", NOW), "u-jonas-becker")).toBe(false);
  });
  it("never matches a note by a person without a user row", () => {
    expect(canEditNote(note("x", NOW, { authorUserId: null }), "u-sabine-mueller")).toBe(false);
  });
});

describe("toActivityTone", () => {
  it("keeps the status token set and maps the old values", () => {
    expect(toActivityTone("critical")).toBe("critical");
    expect(toActivityTone("medium")).toBe("medium");
    expect(toActivityTone("danger")).toBe("critical");
    expect(toActivityTone("neutral")).toBe("low");
    expect(toActivityTone(null)).toBe("low");
  });
});

describe("monthLabel", () => {
  it("names the month in the screen language", () => {
    expect(monthLabel("2026-09", "en")).toBe("September 2026");
    expect(monthLabel("2026-09", "de")).toBe("September 2026");
    expect(monthLabel("2026-03", "de")).toBe("März 2026");
  });
});
