import type { TVars } from "./i18n";

/*
 * Ticket titles and age labels are *templated* backend strings — generated from
 * a fixed set of patterns with values interpolated in ("Trade Licence — expiring
 * in 55 days"). They're structured reference data, not free-form prose, so they
 * translate through pattern matching rather than a machine-translation engine.
 *
 * Each pattern captures the variable parts and re-inserts them into the
 * translated template. The captured subject (a document name, contract ref) is
 * itself passed through `t` so known document names translate too. Anything that
 * matches no pattern is returned unchanged (English fallback).
 */

type Translate = (source: string, vars?: TVars) => string;

/** A contract subject: "Framework Contract FWK-2025-0099" — the type translates, the ref stays. */
const CONTRACT_SUBJECT = /^(Framework Contract|Master Supply Agreement|Service Agreement) ([A-Z]{2,4}-\d{4}-\d{4})$/;

/** The subject a title opens with: a document name, or a contract type plus its ref. */
function translateSubject(subject: string, t: Translate): string {
  const contract = subject.match(CONTRACT_SUBJECT);
  return contract ? `${t(contract[1])} ${contract[2]}` : t(subject);
}

interface TitlePattern {
  /** Matches the English title; group 1 is the subject where present. */
  re: RegExp;
  /** Dictionary key for the translated template. */
  key: string;
  /** Builds the vars from the regex match. */
  vars: (m: RegExpMatchArray, t: Translate) => TVars;
}

const TITLE_PATTERNS: TitlePattern[] = [
  {
    re: /^(.+) — rejected, resubmission pending$/,
    key: "{subject} — rejected, resubmission pending",
    vars: (m, t) => ({ subject: translateSubject(m[1], t) }),
  },
  {
    re: /^(.+) — (\d+) days to expiry$/,
    key: "{subject} — {days} days to expiry",
    vars: (m, t) => ({ subject: translateSubject(m[1], t), days: m[2] }),
  },
  {
    re: /^(.+) — expired (\d+) days ago$/,
    key: "{subject} — expired {days} days ago",
    vars: (m, t) => ({ subject: translateSubject(m[1], t), days: m[2] }),
  },
  {
    re: /^(.+) — expiring in (\d+) days$/,
    key: "{subject} — expiring in {days} days",
    vars: (m, t) => ({ subject: translateSubject(m[1], t), days: m[2] }),
  },
  {
    re: /^(.+) — renewal awaiting review$/,
    key: "{subject} — renewal awaiting review",
    vars: (m, t) => ({ subject: translateSubject(m[1], t) }),
  },
  {
    re: /^(.+) — 30-day auto-notification sent$/,
    key: "{subject} — 30-day auto-notification sent",
    vars: (m, t) => ({ subject: translateSubject(m[1], t) }),
  },
  {
    re: /^(.+) — renewal in progress$/,
    key: "{subject} — renewal in progress",
    vars: (m, t) => ({ subject: translateSubject(m[1], t) }),
  },
  {
    re: /^Invitation stale — (\d+) days without response$/,
    key: "Invitation stale — {days} days without response",
    vars: (m) => ({ days: m[1] }),
  },
  {
    re: /^Invitation sent — 1 day without response$/,
    key: "Invitation sent — 1 day without response",
    vars: () => ({}),
  },
  {
    re: /^Invitation sent — (\d+) days without response$/,
    key: "Invitation sent — {days} days without response",
    vars: (m) => ({ days: m[1] }),
  },
  {
    re: /^Profile completeness (\d+)% — below (\d+)% target$/,
    key: "Profile completeness {pct}% — below {target}% target",
    vars: (m) => ({ pct: m[1], target: m[2] }),
  },
  {
    re: /^Profile completeness (\d+)% — below (\d+)% preferred$/,
    key: "Profile completeness {pct}% — below {target}% preferred",
    vars: (m) => ({ pct: m[1], target: m[2] }),
  },
  {
    re: /^Profile completeness (\d+)% — below (\d+)% threshold$/,
    key: "Profile completeness {pct}% — below {target}% threshold",
    vars: (m) => ({ pct: m[1], target: m[2] }),
  },
];

/** Translate a templated ticket title, falling back to the original. */
export function translateTicketTitle(title: string, t: Translate): string {
  for (const p of TITLE_PATTERNS) {
    const m = title.match(p.re);
    if (m) return t(p.key, p.vars(m, t));
  }
  // Titles with no variable part (e.g. "IBAN change request — awaiting
  // second-eye approval") are plain dictionary entries.
  return t(title);
}

/** Translate a relative age label ("12 days ago", "Today"). */
export function translateAgeLabel(label: string, t: Translate): string {
  const trimmed = label.trim();
  const days = trimmed.match(/^(\d+) days? ago$/);
  if (days) {
    return days[1] === "1" ? t("1 day ago") : t("{days} days ago", { days: days[1] });
  }
  return t(trimmed);
}

/*
 * A compliance document's status note is written from the same small set of
 * sentences, some with the supplier's name in them. Same reasoning as the
 * titles above: templated backend prose, so it matches a pattern rather than
 * going through the dictionary whole.
 */
const STATUS_NOTE_PATTERNS: TitlePattern[] = [
  {
    re: /^(.+) cannot be assigned new work orders until this document is renewed and accepted\. A renewal has been uploaded and is awaiting your review\.$/,
    key: "{supplier} cannot be assigned new work orders until this document is renewed and accepted. A renewal has been uploaded and is awaiting your review.",
    vars: (m) => ({ supplier: m[1] }),
  },
  {
    re: /^(.+) cannot be assigned new work orders until this document is renewed and accepted\.$/,
    key: "{supplier} cannot be assigned new work orders until this document is renewed and accepted.",
    vars: (m) => ({ supplier: m[1] }),
  },
  {
    re: /^The submitted declaration was rejected during review\. (.+) has been asked to correct and resubmit the document\.$/,
    key: "The submitted declaration was rejected during review. {supplier} has been asked to correct and resubmit the document.",
    vars: (m) => ({ supplier: m[1] }),
  },
];

/** Translate a document's status note, falling back to the original. */
export function translateStatusNote(note: string, t: Translate): string {
  for (const p of STATUS_NOTE_PATTERNS) {
    const m = note.match(p.re);
    if (m) return t(p.key, p.vars(m, t));
  }
  // Notes with no supplier name in them are plain dictionary entries.
  return t(note);
}

/**
 * Translate a templated service-catalogue name ("Catalog 3 Piping"), falling
 * back to the original. The trade part goes through the dictionary so it
 * localises with the rest of the reference data.
 */
export function translateCatalogueName(name: string, t: Translate): string {
  const m = name.match(/^Catalog (\d+) (.+)$/);
  if (m) return t("Catalog {number} {trade}", { number: m[1], trade: t(m[2]) });
  return t(name);
}
