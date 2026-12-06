import type { TVars } from "./i18n";

type Translate = (source: string, vars?: TVars) => string;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-03-01" or an ISO timestamp → "1 Mar 2027"; anything else is returned as is. */
export function formatProfileDate(value: string | null | undefined): string {
  if (!value) return "";
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return value;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

/*
 * Activity entries store their action in English, some with a value baked in
 * ("Set inactive until 2027-03-01"). Those are matched here and translated as a
 * template; every other action is a fixed string and goes through t() as is.
 */
const TEMPLATES: { re: RegExp; key: string; vars: (m: RegExpMatchArray) => TVars }[] = [
  { re: /^Set inactive until (\d{4}-\d{2}-\d{2})$/, key: "Set inactive until {date}", vars: (m) => ({ date: formatProfileDate(m[1]) }) },
  { re: /^Owner set to (.+)$/, key: "Owner set to {name}", vars: (m) => ({ name: m[1] }) },
  { re: /^Supplier blocked for (.+)$/, key: "Supplier blocked for {company}", vars: (m) => ({ company: m[1] }) },
  { re: /^Blocked for (.+)$/, key: "Blocked for {company}", vars: (m) => ({ company: m[1] }) },
  { re: /^Unblocked for (.+)$/, key: "Unblocked for {company}", vars: (m) => ({ company: m[1] }) },
  // Document review decisions (lightbox). The document name stays as stored.
  { re: /^First approval for (.+)$/, key: "First approval for {doc}", vars: (m) => ({ doc: m[1] }) },
  { re: /^Update requested for (.+)$/, key: "Update requested for {doc}", vars: (m) => ({ doc: m[1] }) },
  { re: /^Upload requested for (.+)$/, key: "Upload requested for {doc}", vars: (m) => ({ doc: m[1] }) },
  { re: /^Document approved: (.+)$/, key: "Document approved: {doc}", vars: (m) => ({ doc: m[1] }) },
  { re: /^Document rejected: (.+)$/, key: "Document rejected: {doc}", vars: (m) => ({ doc: m[1] }) },
];

export function translateActivityAction(action: string, t: Translate): string {
  for (const { re, key, vars } of TEMPLATES) {
    const m = action.match(re);
    if (m) return t(key, vars(m));
  }
  return t(action);
}
