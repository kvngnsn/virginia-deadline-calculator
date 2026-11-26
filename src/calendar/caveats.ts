import { holidayNames, toIsoDay, usesVirginiaCalendar } from "./court-days.js";

/**
 * Dates where the ported source calendar may not match current law.
 *
 * The calculator keeps the source calendar's arithmetic unchanged and
 * attaches these caveats to affected deadlines, so a reviewer sees exactly
 * which day is in doubt. Checked against Va. Code § 2.2-3300 on
 * law.lis.virginia.gov in Nov 2026.
 *
 *   - source-only-holiday: the source treats the day as a holiday, but
 *     § 2.2-3300 does not list it (Lee-Jackson Day, Christmas Eve). Courts
 *     may be open, so a roll-forward past it may be too generous.
 *   - statutory-holiday-missing: § 2.2-3300 lists the day (Election Day),
 *     but the source treats it as a court day.
 *   - observed-new-year-missing: Jan 1 falls on a Saturday, so Dec 31 is
 *     the observed holiday, but a source bug never lists it (both lists).
 */
export type CalendarCaveatKind =
  | "source-only-holiday"
  | "statutory-holiday-missing"
  | "observed-new-year-missing";

export interface CalendarCaveat {
  date: string;
  kind: CalendarCaveatKind;
  name: string;
  message: string;
}

const SOURCE_ONLY_VA_HOLIDAYS = new Set(["Lee-Jackson Day", "Christmas Eve"]);

function utc(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m - 1, d));
}

/** Election Day: the Tuesday after the first Monday in November. */
export function electionDay(year: number): Date {
  const firstDow = utc(year, 11, 1).getUTCDay();
  const firstMonday = 1 + ((1 - firstDow + 7) % 7);
  return utc(year, 11, firstMonday + 1);
}

/** Caveat for `date` under the jurisdiction's source calendar, or null. */
export function calendarCaveat(
  date: Date,
  jurisdiction: string,
): CalendarCaveat | null {
  const iso = toIsoDay(date);
  const year = date.getUTCFullYear();
  const dow = date.getUTCDay();
  const weekday = dow !== 0 && dow !== 6;

  if (
    weekday &&
    date.getUTCMonth() === 11 &&
    date.getUTCDate() === 31 &&
    utc(year + 1, 1, 1).getUTCDay() === 6
  ) {
    return {
      date: iso,
      kind: "observed-new-year-missing",
      name: "New Year's Day (observed)",
      message: `${iso} is the observed New Year's Day holiday (Jan 1 falls on a Saturday), but a source-calendar bug treats it as a court day.`,
    };
  }

  if (!usesVirginiaCalendar(jurisdiction)) return null;

  const names = holidayNames(date, jurisdiction);
  if (
    weekday &&
    names.length > 0 &&
    names.every((n) => SOURCE_ONLY_VA_HOLIDAYS.has(n))
  ) {
    const name = names.join(" / ");
    return {
      date: iso,
      kind: "source-only-holiday",
      name,
      message: `${iso} is ${name} in the source calendar, so it counts as a non-court day. Current Va. Code § 2.2-3300 does not list it; courts may be open that day.`,
    };
  }

  if (toIsoDay(electionDay(year)) === iso) {
    return {
      date: iso,
      kind: "statutory-holiday-missing",
      name: "Election Day",
      message: `${iso} is Election Day, a legal holiday under current Va. Code § 2.2-3300, but the source calendar treats it as a court day.`,
    };
  }

  return null;
}
