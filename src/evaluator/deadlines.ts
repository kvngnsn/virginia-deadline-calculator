import type { Rule } from "../schema/rule.js";
import type { TimeSpec } from "../schema/time-spec.js";
import type { Deadline } from "../schema/deadline.js";
import { isDeadlineRule } from "../schema/rule.js";
import {
  calendarDaysBetween,
  calendarDayAdd,
  calendarMonthAdd,
  calendarYearAdd,
  courtDayAdd,
  isCourtDay,
  nextCourtDay,
  previousCourtDay,
} from "../calendar/court-days.js";
import type { EvalError } from "./errors.js";
import { evalError } from "./errors.js";

/**
 * The event shape the deadline evaluator needs. Callers project their own
 * case timeline to this shape.
 */
export interface CaseEventForRules {
  type: string;
  subtype?: string | undefined;
  eventDate: Date;
}

export interface CaseFactsForRules {
  /** Most-specific jurisdiction (drives holiday list selection). */
  jurisdiction: string;
  /** All events that have happened in the case timeline. */
  events: CaseEventForRules[];
  /** "Now" — used for daysRemaining / isOverdue. */
  asOfDate: Date;
}

export interface DeadlineComputationResult {
  deadlines: Deadline[];
  errors: EvalError[];
  /** Rules that need a manual deadline (kind: 'manual' trigger). */
  manualEntryRequired: Array<{ ruleId: string; description: string }>;
}

function applyTimeSpec(
  base: Date,
  spec: TimeSpec,
  jurisdiction: string,
): { rawDate: Date; rounded: Date; roundingApplied?: "next_court_day" | "previous_court_day" } {
  const sign = spec.direction === "before" ? -1 : 1;
  // 'within' is treated like 'after' for the raw calculation; the meaning
  // ("must occur within X") is a reviewer-facing label, not arithmetic.
  let raw: Date;
  switch (spec.unit) {
    case "calendar_days":
      raw = calendarDayAdd(base, sign * spec.amount);
      break;
    case "court_days":
      raw = courtDayAdd(base, sign * spec.amount, jurisdiction);
      break;
    case "months":
      raw = calendarMonthAdd(base, sign * spec.amount);
      break;
    case "years":
      raw = calendarYearAdd(base, sign * spec.amount);
      break;
  }

  if (spec.rounding === "none" || isCourtDay(raw, jurisdiction)) {
    return { rawDate: raw, rounded: raw };
  }
  if (spec.rounding === "next_court_day") {
    return {
      rawDate: raw,
      rounded: nextCourtDay(raw, jurisdiction),
      roundingApplied: "next_court_day",
    };
  }
  return {
    rawDate: raw,
    rounded: previousCourtDay(raw, jurisdiction),
    roundingApplied: "previous_court_day",
  };
}

function findTriggerEvent(
  rule: Rule,
  facts: CaseFactsForRules,
): CaseEventForRules | null {
  if (!isDeadlineRule(rule)) return null;
  const trigger = rule.structuredRule.trigger;
  if (trigger.kind !== "event") return null;
  for (const ev of facts.events) {
    if (ev.type !== trigger.eventType) continue;
    if (trigger.eventSubtype && ev.subtype !== trigger.eventSubtype) continue;
    return ev;
  }
  return null;
}

/**
 * Compute deadlines for every deadline-category rule in the input set.
 *
 * Non-deadline rules are silently skipped (the same input list typically
 * comes straight out of `filterApplicableRules` and includes formatting,
 * pleading, and jurisdictional rules too).
 *
 * Errors are collected, not thrown:
 *   - 'missing_fact'    : the trigger event isn't in `facts.events`
 *   - 'unparseable_date': the trigger event has no/invalid eventDate
 *   - 'unsupported_category': a deadline rule whose trigger is `date` (a
 *     not-yet-implemented kind) — surfaced so callers can route to a
 *     manual-entry queue rather than silently dropping the rule.
 *
 * Manual-trigger rules are returned in `manualEntryRequired` rather than
 * as deadlines; the caller surfaces these to the user for hand-entry.
 *
 * @example
 *   const { deadlines, errors } = computeDeadlines(rules, {
 *     jurisdiction: 'VA',
 *     events: [{ type: 'injury', eventDate: new Date('2024-05-22T00:00:00Z') }],
 *     asOfDate: new Date('2026-04-27T00:00:00Z'),
 *   });
 */
export function computeDeadlines(
  rules: Rule[],
  facts: CaseFactsForRules,
): DeadlineComputationResult {
  const deadlines: Deadline[] = [];
  const errors: EvalError[] = [];
  const manualEntryRequired: Array<{ ruleId: string; description: string }> = [];

  for (const rule of rules) {
    if (!isDeadlineRule(rule)) continue;
    const trigger = rule.structuredRule.trigger;

    if (trigger.kind === "manual") {
      manualEntryRequired.push({
        ruleId: rule.id,
        description: trigger.description,
      });
      continue;
    }
    if (trigger.kind === "date") {
      // 'date' triggers reference a path on a structured object the
      // evaluator doesn't have (it only sees events). Surface to the
      // caller so it can resolve the path against its own state.
      errors.push(
        evalError(
          rule.id,
          "unsupported_category",
          `Trigger kind 'date' (path: ${trigger.dateField}) requires a structured fact resolver — not supported by the standalone evaluator. Resolve the date and pass it as an event.`,
        ),
      );
      continue;
    }

    const ev = findTriggerEvent(rule, facts);
    if (!ev) {
      errors.push(
        evalError(
          rule.id,
          "missing_fact",
          `No '${trigger.eventType}'${trigger.eventSubtype ? `/${trigger.eventSubtype}` : ""} event found in case facts.`,
        ),
      );
      continue;
    }
    if (!(ev.eventDate instanceof Date) || isNaN(ev.eventDate.getTime())) {
      errors.push(
        evalError(
          rule.id,
          "unparseable_date",
          `Trigger event '${trigger.eventType}' has no parseable eventDate.`,
        ),
      );
      continue;
    }

    const { rawDate, rounded, roundingApplied } = applyTimeSpec(
      ev.eventDate,
      rule.structuredRule.timeSpec,
      facts.jurisdiction,
    );

    const daysRemaining = calendarDaysBetween(rounded, facts.asOfDate);
    deadlines.push({
      ruleId: rule.id,
      citation: rule.citation,
      jurisdiction: rule.jurisdictions[0] ?? facts.jurisdiction,
      description: rule.description,
      dueDate: rounded,
      daysRemaining,
      isOverdue: daysRemaining < 0,
      calculatedFrom: {
        eventType: ev.type,
        eventDate: ev.eventDate,
        rawDate,
        ...(roundingApplied ? { roundingApplied } : {}),
      },
    });
  }

  return { deadlines, errors, manualEntryRequired };
}
