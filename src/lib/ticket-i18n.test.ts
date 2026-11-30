import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { TVars } from "./i18n";
import { translateTicketTitle } from "./ticket-i18n";

/** Marks what went through the dictionary: «key», with vars filled in. */
const t = (source: string, vars?: TVars) =>
  `«${vars ? source.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : source}»`;

describe("translateTicketTitle", () => {
  it("translates a contract's type and keeps its ref as is", () => {
    expect(translateTicketTitle("Framework Contract FWK-2025-0099 — 8 days to expiry", t)).toBe(
      "««Framework Contract» FWK-2025-0099 — 8 days to expiry»"
    );
    expect(translateTicketTitle("Master Supply Agreement MSA-2023-0031 — 74 days to expiry", t)).toBe(
      "««Master Supply Agreement» MSA-2023-0031 — 74 days to expiry»"
    );
    expect(translateTicketTitle("Service Agreement SVC-2021-0015 — renewal in progress", t)).toBe(
      "««Service Agreement» SVC-2021-0015 — renewal in progress»"
    );
  });

  it("matches the 30-day auto-notification title", () => {
    expect(translateTicketTitle("ISO 45001 Certificate — 30-day auto-notification sent", t)).toBe(
      "««ISO 45001 Certificate» — 30-day auto-notification sent»"
    );
  });

  it("still passes a document subject through the dictionary", () => {
    expect(translateTicketTitle("Trade Licence — expiring in 55 days", t)).toBe("««Trade Licence» — expiring in 55 days»");
  });

  it("has German for every key these titles use", () => {
    const source = readFileSync(new URL("./i18n.tsx", import.meta.url), "utf8");
    for (const key of [
      "Framework Contract",
      "Master Supply Agreement",
      "Service Agreement",
      "ISO 45001 Certificate",
      "{subject} — 30-day auto-notification sent",
      "{subject} — {days} days to expiry",
      "{subject} — renewal in progress",
    ]) {
      expect(source, key).toContain(`"${key}":`);
    }
  });
});
