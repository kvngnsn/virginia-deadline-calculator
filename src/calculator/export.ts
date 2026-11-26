import type { CalculateResult, CalculatedDeadline } from "./calculate.js";

/**
 * Calendar (.ics) and spreadsheet (.csv) exports of a calculation.
 * Pure string builders; the caller saves or downloads the result.
 */

const PRODUCT = "-//virginia-deadline-calculator//EN";
const DISCLAIMER =
  "Not legal advice. Draft for attorney review; verify against official sources.";

function icsEscape(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** UTF-8 byte length of one code point. */
function utf8Length(ch: string): number {
  const cp = ch.codePointAt(0) ?? 0;
  return cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
}

/** Fold a content line at 75 octets (RFC 5545 § 3.1), continuation lines start with a space. */
function fold(line: string): string {
  let total = 0;
  for (const ch of line) total += utf8Length(ch);
  if (total <= 75) return line;
  const out: string[] = [];
  let current = "";
  let currentBytes = 0;
  for (const ch of line) {
    const n = utf8Length(ch);
    const limit = out.length === 0 ? 75 : 74;
    if (currentBytes + n > limit) {
      out.push(current);
      current = "";
      currentBytes = 0;
    }
    current += ch;
    currentBytes += n;
  }
  out.push(current);
  return out.join("\r\n ");
}

function compact(iso: string): string {
  return iso.replace(/-/g, "");
}

function nextDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function eventDescription(d: CalculatedDeadline): string {
  const lines = [
    `${d.citation}`,
    `How computed: ${d.howComputed}`,
    d.verify ? `VERIFY: ${d.verifyReasons.join(" | ")}` : "Status: unverified rule.",
    d.notes.length ? `Notes: ${d.notes.join(" | ")}` : "",
    `Source: ${d.sourceUrl}`,
    DISCLAIMER,
  ];
  return lines.filter(Boolean).join("\n");
}

/**
 * All-day VEVENTs, one per computed deadline. DTSTAMP is the as-of date so
 * output is deterministic.
 */
export function toICS(result: CalculateResult, opts: { calendarName?: string } = {}): string {
  const stamp = `${compact(result.asOf)}T000000Z`;
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:${PRODUCT}`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsEscape(opts.calendarName ?? "Virginia deadlines (verify)")}`,
  ];
  for (const d of result.deadlines) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:vdc-${d.ruleId}-${compact(d.dueDate)}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(d.dueDate)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(d.dueDate))}`,
      `SUMMARY:${icsEscape(`${d.verify ? "[VERIFY] " : ""}${d.label}`)}`,
      `DESCRIPTION:${icsEscape(eventDescription(d))}`,
      `URL:${d.sourceUrl}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export const CSV_COLUMNS = [
  "due_date",
  "weekday",
  "deadline",
  "citation",
  "category",
  "trigger",
  "trigger_date",
  "days_remaining",
  "how_computed",
  "verify",
  "verify_reasons",
  "notes",
  "provenance",
  "source_url",
] as const;

function csvCell(value: string | number | boolean): string {
  let s = String(value);
  // Spreadsheet formula-injection guard for text cells.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV with a header row; computed deadlines first, then manual-entry rules (no date). */
export function toCSV(result: CalculateResult): string {
  const rows: Array<Array<string | number | boolean>> = [Array.from(CSV_COLUMNS)];
  for (const d of result.deadlines) {
    rows.push([
      d.dueDate,
      d.weekday,
      d.label,
      d.citation,
      d.category,
      d.trigger.label,
      d.trigger.date,
      d.daysRemaining,
      d.howComputed,
      d.verify ? "yes" : "no",
      d.verifyReasons.join(" | "),
      d.notes.join(" | "),
      d.provenance,
      d.sourceUrl,
    ]);
  }
  for (const m of result.manual) {
    rows.push([
      "MANUAL ENTRY",
      "",
      m.label,
      m.citation,
      m.category,
      "",
      "",
      "",
      m.instructions,
      "yes",
      m.verifyReasons.join(" | "),
      m.notes.join(" | "),
      m.provenance,
      m.sourceUrl,
    ]);
  }
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
