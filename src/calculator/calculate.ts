import type { Rule } from "../schema/rule.js";
import { isDeadlineRule } from "../schema/rule.js";
import type { RuleCategory } from "../schema/category.js";
import type { TimeSpec } from "../schema/time-spec.js";
import { computeDeadlines, type CaseEventForRules } from "../evaluator/deadlines.js";
import {
  calendarDayAdd,
  holidayNames,
  isCourtDay,
  nextCourtDay,
  toIsoDay,
} from "../calendar/court-days.js";
import { calendarCaveat } from "../calendar/caveats.js";
import { vaDeadlineRules, RULE_REVIEW, type RuleProvenance } from "../rules/index.js";
import {
  CASE_EVENTS,
  eventForTrigger,
  parseIsoDay,
  toRuleEvent,
  type CaseEventDefinition,
  type CaseEventKey,
} from "./events.js";
import {
  calendarForRule,
  courtDefinition,
  rulesForCourt,
  type CourtDefinition,
  type CourtKey,
} from "./courts.js";

export interface CalculateInput {
  /** Case events as `YYYY-MM-DD` strings. Blank or missing entries are ignored. */
  events: Partial<Record<CaseEventKey, string>>;
  /** "Today" for days-remaining, as `YYYY-MM-DD`. Required: the library never reads the clock. */
  asOf: string;
  /** Defaults to `va-circuit`. */
  court?: CourtKey;
  /** Override the rule set (defaults to every rule in `vaDeadlineRules`). */
  rules?: Rule[];
}

export interface CalculatedDeadline {
  ruleId: string;
  label: string;
  category: RuleCategory;
  citation: string;
  /** Rule statement (verbatim official text for rulebook-text rules). */
  description: string;
  dueDate: string;
  weekday: string;
  /** Date before any court-day rounding. */
  rawDate: string;
  daysRemaining: number;
  isOverdue: boolean;
  trigger: { key: CaseEventKey | null; label: string; date: string };
  calendar: "VA" | "US";
  rounding: TimeSpec["rounding"];
  roundingApplied: "next_court_day" | "previous_court_day" | null;
  /** One-paragraph explanation of the arithmetic. */
  howComputed: string;
  /** The rule's own extension / tolling / condition notes. */
  notes: string[];
  verify: boolean;
  verifyReasons: string[];
  provenance: RuleProvenance;
  status: "unverified";
  sourceUrl: string;
  /** Keys into RULE_TEXT for the official text, when bundled. */
  ruleText: string[];
}

export interface ManualEntry {
  ruleId: string;
  label: string;
  category: RuleCategory;
  provenance: RuleProvenance;
  citation: string;
  description: string;
  instructions: string;
  notes: string[];
  verifyReasons: string[];
  sourceUrl: string;
}

export interface MissingTrigger {
  ruleId: string;
  label: string;
  citation: string;
  needs: CaseEventKey | null;
  needsLabel: string;
}

export interface InputProblem {
  key: string;
  value: string;
  message: string;
}

export interface CalculateResult {
  asOf: string;
  court: CourtDefinition;
  /** Computed deadlines, earliest first. */
  deadlines: CalculatedDeadline[];
  /** Rules that need a date a person must work out (source trigger kind "manual"). */
  manual: ManualEntry[];
  /** Rules that would run if another case date were entered. */
  missing: MissingTrigger[];
  problems: InputProblem[];
}

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const DOW_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

function dow(d: Date): string {
  return DOW[d.getUTCDay()]!;
}

function unitText(spec: TimeSpec): string {
  const one = spec.amount === 1;
  switch (spec.unit) {
    case "calendar_days":
      return one ? "calendar day" : "calendar days";
    case "court_days":
      return one ? "court day" : "court days";
    case "months":
      return one ? "month" : "months";
    case "years":
      return one ? "year" : "years";
  }
}

/** Why a date is not a court day: "Saturday", "Memorial Day", … */
function nonCourtReason(d: Date, calendar: string): string {
  const names = holidayNames(d, calendar);
  const day = d.getUTCDay();
  const weekend = day === 0 || day === 6 ? DOW_LONG[day]! : null;
  return [weekend, ...names].filter(Boolean).join(", ");
}

/** Days from `from` (inclusive) toward `to` (exclusive), one step at a time. */
function walk(from: Date, to: Date): Date[] {
  const out: Date[] = [];
  const step = to.getTime() >= from.getTime() ? 1 : -1;
  let d = from;
  for (let i = 0; i < 400 && toIsoDay(d) !== toIsoDay(to); i++) {
    out.push(d);
    d = calendarDayAdd(d, step);
  }
  return out;
}

function explain(args: {
  rule: Rule & { structuredRule: { timeSpec: TimeSpec } };
  triggerLabel: string;
  eventDate: Date;
  raw: Date;
  due: Date;
  roundingApplied: "next_court_day" | "previous_court_day" | null;
  calendar: "VA" | "US";
}): { text: string; reasons: string[] } {
  const { rule, triggerLabel, eventDate, raw, due, roundingApplied, calendar } = args;
  const spec = rule.structuredRule.timeSpec;
  const op = spec.direction === "before" ? "minus" : "plus";
  const calName = calendar === "VA" ? "Virginia" : "federal";
  const parts: string[] = [
    `${triggerLabel} ${toIsoDay(eventDate)} ${op} ${spec.amount} ${unitText(spec)} = ${toIsoDay(raw)} (${dow(raw)}).`,
  ];
  const reasons: string[] = [];

  if (spec.unit === "court_days") {
    parts.push(`Court days skip weekends and the holidays in the source ${calName} calendar.`);
    for (const d of walk(eventDate, raw)) {
      const c = calendarCaveat(d, calendar);
      if (c && c.kind === "source-only-holiday") {
        reasons.push(`The court-day count skipped ${c.date} (${c.name}). ${c.message} If so, the count shifts by a day.`);
      }
    }
  }

  if (roundingApplied) {
    const skipped = walk(raw, due);
    const why = skipped.map((d) => `${toIsoDay(d)} ${nonCourtReason(d, calendar)}`).join("; ");
    const dir = roundingApplied === "next_court_day" ? "forward" : "back";
    parts.push(
      `Not a court day (${why}), so moved ${dir} to ${toIsoDay(due)} (${dow(due)}) using the source ${calName} calendar.`,
    );
    if (roundingApplied === "next_court_day") {
      parts.push("Weekend/holiday roll-forward as implemented in the source calendar (compare Va. Code § 1-210(B)).");
    } else {
      reasons.push(
        "Moved back to the previous court day because the date fell on a weekend or holiday. That is the source schema's convention for “before” deadlines, not a rule from the text.",
      );
    }
    const firstDisputed = skipped
      .map((d) => calendarCaveat(d, calendar))
      .find((c) => c?.kind === "source-only-holiday");
    if (firstDisputed) {
      reasons.push(
        `The ${dir === "forward" ? "roll-forward" : "roll-back"} passed ${firstDisputed.date} (${firstDisputed.name}). ${firstDisputed.message} If the clerk's office was open, the deadline may be ${firstDisputed.date}.`,
      );
    }
  } else if (spec.rounding === "none" && !isCourtDay(raw, calendar)) {
    const next = nextCourtDay(raw, calendar);
    parts.push(`${toIsoDay(raw)} is not a court day (${nonCourtReason(raw, calendar)}), but this rule does not roll the date (source rounding: none).`);
    reasons.push(
      `The date falls on a ${nonCourtReason(raw, calendar)}. Va. Code § 1-210(C) may allow the action to be brought on the next day the clerk's office is open (${toIsoDay(next)} in the source calendar). The earlier date is shown; rely on the later one only after verifying.`,
    );
  } else if (spec.rounding !== "none") {
    parts.push("That is a court day, so no adjustment.");
  }

  const dueCaveat = calendarCaveat(due, calendar);
  if (dueCaveat && dueCaveat.kind !== "source-only-holiday") {
    reasons.push(
      spec.direction === "before"
        ? `${dueCaveat.message} Consider finishing by the court day before.`
        : `${dueCaveat.message} If the clerk's office was closed, Va. Code § 1-210 may extend the deadline to the next business day; the earlier date is shown.`,
    );
  }

  return { text: parts.join(" "), reasons };
}

function reviewFor(rule: Rule) {
  return (
    RULE_REVIEW[rule.id] ?? {
      label: rule.citation,
      provenance: "seed" as const,
      status: "unverified" as const,
      verifyNotes: ["No review entry for this rule."],
      ruleText: [],
    }
  );
}

function defForEvent(ev: CaseEventForRules): CaseEventDefinition | undefined {
  return CASE_EVENTS.find((e) => e.eventType === ev.type && e.eventSubtype === ev.subtype);
}

/**
 * Compute every deadline the rule set supports from the case dates given.
 *
 * Pure: same input, same output; no clock, no I/O. Arithmetic is the
 * ported evaluator's (`computeDeadlines`); this wrapper picks rules for
 * the court, explains each result, and attaches "verify" reasons.
 *
 * @example
 *   calculateDeadlines({ events: { injury: "2024-05-22" }, asOf: "2026-04-27" })
 *     .deadlines[0].dueDate // → "2026-05-22"
 */
export function calculateDeadlines(input: CalculateInput): CalculateResult {
  const asOfDate = parseIsoDay(input.asOf);
  if (!asOfDate) throw new Error(`asOf must be a YYYY-MM-DD date, got "${input.asOf}"`);
  const court = courtDefinition(input.court ?? "va-circuit");
  const problems: InputProblem[] = [];

  const events: CaseEventForRules[] = [];
  for (const def of CASE_EVENTS) {
    const value = input.events[def.key];
    if (value === undefined || value === null || String(value).trim() === "") continue;
    const date = parseIsoDay(String(value));
    if (!date) {
      problems.push({ key: def.key, value: String(value), message: `${def.label}: not a valid YYYY-MM-DD date.` });
      continue;
    }
    events.push(toRuleEvent(def, date));
  }

  const rules = rulesForCourt((input.rules ?? vaDeadlineRules).filter(isDeadlineRule), court.key);
  const byId = new Map(rules.map((r) => [r.id, r] as const));
  const deadlines: CalculatedDeadline[] = [];
  const manual: ManualEntry[] = [];
  const missing: MissingTrigger[] = [];

  for (const calendar of ["VA", "US"] as const) {
    const group = rules.filter((r) => calendarForRule(r) === calendar);
    if (group.length === 0) continue;
    const result = computeDeadlines(group, { jurisdiction: calendar, events, asOfDate });

    for (const d of result.deadlines) {
      const rule = byId.get(d.ruleId)!;
      if (!isDeadlineRule(rule)) continue;
      const review = reviewFor(rule);
      const t = rule.structuredRule.trigger;
      // Same match the evaluator uses: first event of the type, subtype if the rule names one.
      const ev =
        t.kind === "event"
          ? events.find((e) => e.type === t.eventType && (!t.eventSubtype || e.subtype === t.eventSubtype))
          : undefined;
      const def = ev ? defForEvent(ev) : undefined;
      const raw = d.calculatedFrom.rawDate ?? d.dueDate;
      const roundingApplied = d.calculatedFrom.roundingApplied ?? null;
      const { text, reasons } = explain({
        rule,
        triggerLabel: def?.label ?? d.calculatedFrom.eventType,
        eventDate: d.calculatedFrom.eventDate,
        raw,
        due: d.dueDate,
        roundingApplied,
        calendar,
      });
      const verifyReasons = [...review.verifyNotes, ...reasons];
      deadlines.push({
        ruleId: rule.id,
        label: review.label,
        category: rule.category,
        citation: rule.citation,
        description: rule.description,
        dueDate: toIsoDay(d.dueDate),
        weekday: DOW_LONG[d.dueDate.getUTCDay()]!,
        rawDate: toIsoDay(raw),
        daysRemaining: d.daysRemaining,
        isOverdue: d.isOverdue,
        trigger: { key: def?.key ?? null, label: def?.label ?? d.calculatedFrom.eventType, date: toIsoDay(d.calculatedFrom.eventDate) },
        calendar,
        rounding: rule.structuredRule.timeSpec.rounding,
        roundingApplied,
        howComputed: text,
        notes: rule.structuredRule.extensions ?? [],
        verify: verifyReasons.length > 0,
        verifyReasons,
        provenance: review.provenance,
        status: review.status,
        sourceUrl: rule.sourceUrl,
        ruleText: review.ruleText,
      });
    }

    for (const m of result.manualEntryRequired) {
      const rule = byId.get(m.ruleId)!;
      const review = reviewFor(rule);
      manual.push({
        ruleId: rule.id,
        label: review.label,
        category: rule.category,
        provenance: review.provenance,
        citation: rule.citation,
        description: rule.description,
        instructions: m.description,
        notes: isDeadlineRule(rule) ? rule.structuredRule.extensions ?? [] : [],
        verifyReasons: ["Manual entry required: the source rule cannot be computed from case dates.", ...review.verifyNotes],
        sourceUrl: rule.sourceUrl,
      });
    }

    for (const e of result.errors) {
      if (e.kind !== "missing_fact") continue;
      const rule = byId.get(e.ruleId)!;
      if (!isDeadlineRule(rule) || rule.structuredRule.trigger.kind !== "event") continue;
      const trig = rule.structuredRule.trigger;
      const def = eventForTrigger(trig.eventType, trig.eventSubtype);
      missing.push({
        ruleId: rule.id,
        label: reviewFor(rule).label,
        citation: rule.citation,
        needs: def?.key ?? null,
        needsLabel: def?.label ?? trig.eventType,
      });
    }
  }

  deadlines.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.label.localeCompare(b.label));
  return { asOf: toIsoDay(asOfDate), court, deadlines, manual, missing, problems };
}
