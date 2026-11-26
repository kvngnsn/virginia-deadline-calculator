/**
 * Virginia state holidays per Va. Code § 2.2-3300.
 *
 * VA observes the federal holidays plus a state-specific set:
 *   - Lee-Jackson Day: third Friday in January (state, not federal)
 *   - Columbus Day: VA observes on the same Monday as the federal calendar
 *   - Day after Thanksgiving: state holiday
 *   - Christmas Eve (Dec 24): state holiday
 *
 * Weekend-observance for fixed-date items (Christmas Eve, etc.) follows
 * the same Friday/Monday rule used by 5 U.S.C. § 6103.
 *
 * VERIFY: ported unchanged from the source app. See `vaHolidayEntries`
 * for how this list differs from current § 2.2-3300.
 */

type ISO = `${number}-${number}-${number}`;

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}
function iso(year: number, month: number, day: number): ISO {
  return `${year}-${pad(month)}-${pad(day)}` as ISO;
}
function dayOfWeek(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}
function observed(year: number, month: number, day: number): ISO {
  const dow = dayOfWeek(year, month, day);
  if (dow === 6) return iso(year, month, day - 1);
  if (dow === 0) return iso(year, month, day + 1);
  return iso(year, month, day);
}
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

import { federalHolidayEntries, type HolidayEntry } from "./holidays-federal.js";

/**
 * Named Virginia holidays for `year`, as implemented in the source app:
 * the federal list plus Lee-Jackson Day, the day after Thanksgiving, and
 * Christmas Eve. `vaHolidays` is derived from this list.
 *
 * VERIFY: this list is ported unchanged. Current Va. Code § 2.2-3300
 * (checked Nov 2026) does not list Lee-Jackson Day or Christmas Eve and
 * does list Election Day, which this list omits. calendar/caveats.ts
 * flags affected dates instead of silently changing the computation.
 */
export function vaHolidayEntries(year: number): HolidayEntry[] {
  const out: HolidayEntry[] = [...federalHolidayEntries(year)];

  // Lee-Jackson Day — 3rd Friday in January.
  out.push([nthWeekdayOfMonth(year, 1, 5, 3), "Lee-Jackson Day"]);

  // Day after Thanksgiving (Friday following the 4th Thursday in Nov).
  const thx = nthWeekdayOfMonth(year, 11, 4, 4);
  // Parse the day-of-month off the iso and add 1.
  const thxParts = thx.split("-").map((p) => Number(p));
  const dayAfterThx = iso(thxParts[0]!, thxParts[1]!, thxParts[2]! + 1);
  out.push([dayAfterThx, "Day after Thanksgiving"]);

  // Christmas Eve.
  out.push([observed(year, 12, 24), "Christmas Eve"]);

  return out;
}

/**
 * Virginia state-court holidays for `year`. Includes the full federal
 * set plus Lee-Jackson Day, day-after-Thanksgiving, and Christmas Eve.
 *
 * Returned as a Set of ISO date strings (YYYY-MM-DD).
 */
export function vaHolidays(year: number): Set<string> {
  return new Set(vaHolidayEntries(year).map(([iso]) => iso));
}
