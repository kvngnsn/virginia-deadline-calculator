/**
 * Federal holidays per 5 U.S.C. § 6103.
 *
 * Eleven holidays: New Year's Day, MLK Day, Washington's Birthday,
 * Memorial Day, Juneteenth, Independence Day, Labor Day, Columbus
 * Day, Veterans Day, Thanksgiving, and Christmas Day.
 *
 * "Observed" rule: when a fixed-date holiday falls on a Saturday it
 * is observed the preceding Friday; on a Sunday, the following Monday.
 * The functions below return the *observed* date for the calendar year
 * the caller asks about.
 */

type ISO = `${number}-${number}-${number}`;

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}
function iso(year: number, month: number, day: number): ISO {
  return `${year}-${pad(month)}-${pad(day)}` as ISO;
}

/** 0 = Sun, 6 = Sat. */
function dayOfWeek(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Move a fixed-date holiday to its observed Friday/Monday if needed. */
function observed(year: number, month: number, day: number): ISO {
  const dow = dayOfWeek(year, month, day);
  if (dow === 6) {
    // Saturday → preceding Friday
    return iso(year, month, day - 1);
  }
  if (dow === 0) {
    // Sunday → following Monday
    return iso(year, month, day + 1);
  }
  return iso(year, month, day);
}

/** Nth occurrence of `weekday` (0=Sun..6=Sat) in `month` of `year`. */
function nthWeekdayOfMonth(
  year: number,
  month: number,
  weekday: number,
  n: number,
): ISO {
  const firstDow = dayOfWeek(year, month, 1);
  const offset = (weekday - firstDow + 7) % 7;
  const day = 1 + offset + (n - 1) * 7;
  return iso(year, month, day);
}

/** Last occurrence of `weekday` in `month` of `year`. */
function lastWeekdayOfMonth(
  year: number,
  month: number,
  weekday: number,
): ISO {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lastDow = dayOfWeek(year, month, lastDay);
  const offset = (lastDow - weekday + 7) % 7;
  return iso(year, month, lastDay - offset);
}

/** One calendar entry: [ISO date, holiday name]. */
export type HolidayEntry = readonly [iso: string, name: string];

/**
 * Named federal holidays for `year`, in calendar order, already adjusted
 * for weekend observance. Same dates as `federalHolidays` (which is
 * derived from this list); the names exist so output can say which
 * holiday caused a roll-forward.
 *
 * Known source gap (kept as-is): when Jan 1 falls on a Saturday, the
 * observed Friday is Dec 31 of the prior year, but `observed()` emits
 * the invalid string "YYYY-01-00", so that Dec 31 is never treated as a
 * holiday. See calendar/caveats.ts.
 */
export function federalHolidayEntries(year: number): HolidayEntry[] {
  return [
    [observed(year, 1, 1), "New Year's Day"],
    [nthWeekdayOfMonth(year, 1, 1, 3), "Martin Luther King, Jr. Day"], // 3rd Monday in January
    [nthWeekdayOfMonth(year, 2, 1, 3), "Washington's Birthday"], // 3rd Monday in February
    [lastWeekdayOfMonth(year, 5, 1), "Memorial Day"], // last Monday in May
    [observed(year, 6, 19), "Juneteenth"],
    [observed(year, 7, 4), "Independence Day"],
    [nthWeekdayOfMonth(year, 9, 1, 1), "Labor Day"], // 1st Monday in September
    [nthWeekdayOfMonth(year, 10, 1, 2), "Columbus Day"], // 2nd Monday in October
    [observed(year, 11, 11), "Veterans Day"],
    [nthWeekdayOfMonth(year, 11, 4, 4), "Thanksgiving Day"], // 4th Thursday in November
    [observed(year, 12, 25), "Christmas Day"],
  ];
}

/**
 * Federal holidays for a given calendar year, returned as ISO date strings
 * (YYYY-MM-DD), already adjusted for weekend-observance.
 */
export function federalHolidays(year: number): Set<string> {
  return new Set(federalHolidayEntries(year).map(([iso]) => iso));
}
