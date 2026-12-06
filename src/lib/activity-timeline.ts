import type { ActivityEntry, SupplierNote } from "@/types";

/**
 * Activity & notes tab: one timeline of activity_log entries and internal
 * notes. Pure, so grouping, filtering and the author rule are tested apart
 * from the screen.
 */

export type TimelineFilter = "all" | "notes" | "status" | "document" | "data";

export const TIMELINE_FILTERS: { value: TimelineFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "notes", label: "Notes" },
  { value: "status", label: "Status" },
  { value: "document", label: "Documents" },
  { value: "data", label: "Data changes" },
];

export type TimelineItem =
  | { type: "activity"; id: string; at: string; entry: ActivityEntry }
  | { type: "note"; id: string; at: string; note: SupplierNote };

/** "today", "yesterday", or a month as "YYYY-MM". */
export type TimelineGroupKey = "today" | "yesterday" | `${number}-${string}`;

export interface TimelineGroup {
  key: TimelineGroupKey;
  items: TimelineItem[];
}

export interface Timeline {
  /** Pinned notes, newest first, above the groups; not repeated below. */
  pinned: SupplierNote[];
  groups: TimelineGroup[];
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function groupKey(at: string, now: Date): TimelineGroupKey {
  const d = new Date(at);
  const days = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function matches(item: TimelineItem, filter: TimelineFilter): boolean {
  if (filter === "all") return true;
  if (filter === "notes") return item.type === "note";
  return item.type === "activity" && item.entry.kind === filter;
}

export function buildTimeline(
  entries: ActivityEntry[],
  notes: SupplierNote[],
  filter: TimelineFilter,
  now: Date
): Timeline {
  const showNotes = filter === "all" || filter === "notes";
  const pinned = showNotes
    ? notes.filter((n) => n.pinned).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];
  const items: TimelineItem[] = [
    ...entries.map((entry): TimelineItem => ({ type: "activity", id: `a:${entry.id}`, at: entry.occurredAt, entry })),
    ...notes.filter((n) => !n.pinned).map((note): TimelineItem => ({ type: "note", id: `n:${note.id}`, at: note.createdAt, note })),
  ]
    .filter((i) => matches(i, filter))
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  const groups: TimelineGroup[] = [];
  for (const item of items) {
    const key = groupKey(item.at, now);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push(item);
    else groups.push({ key, items: [item] });
  }
  return { pinned, groups };
}

/** Only the author edits or deletes a note; people of another principal never match. */
export const canEditNote = (note: Pick<SupplierNote, "authorUserId">, userId: string) =>
  note.authorUserId !== null && note.authorUserId === userId;

/** Month heading ("June 2026" / "Juni 2026") in the screen's language. */
export function monthLabel(key: TimelineGroupKey, lang: string): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", { month: "long", year: "numeric" });
}
