import { vaHolidays, vaHolidayEntries } from "./holidays-va.js";
import { federalHolidays, federalHolidayEntries, type HolidayEntry } from "./holidays-federal.js";

/**
 * Court-day calendar arithmetic.
 *
 * "Court day" = not Saturday, not Sunday, and not a holiday on the
 * holiday list applicable to the jurisdiction. The calendar is
 * deterministic and offline — no network, no system clock reads.
 *
 * Jurisdiction strings:
 *   - 'VA' or any 'VA-*' descendant → VA state-court holiday list
 *   - 'FEDERAL' or 'US-*'           → federal holiday list (5 USC § 6103)
 *   - anything else                  → federal as a safe default
 *
 * Date handling: all dates are treated as calendar days in UTC. Callers
 * pass `Date` objects whose UTC date components matter; the time-of-day
 * is ignored. The returned `Date` has its UTC time set to midnight.
 *
 * Port fix: the source used date-fns `addDays`/`addMonths`/`addYears`,
 * which work in the machine's LOCAL time zone. On UTC-midnight inputs that
 * shifted results by a day whenever a period crossed a daylight-saving
 * change outside UTC (e.g. 2026-03-01 + 21 days gave 2026-03-21 in US
 * Eastern time). All arithmetic below is now pure UTC, with the same
 * end-of-month clamping date-fns applies to months and years.
 */

/** Add calendar days in UTC. */
function addDays(d: Date, days: number): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + days));
}

/** Add months in UTC, clamping to the last day of a shorter month (date-fns semantics). */
function addMonths(d: Date, months: number): Date {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), lastDay)));
}

function addYears(d: Date, years: number): Date {
  return addMonths(d, years * 12);
}

/** Whole calendar days from `from` to `to` (UTC dates; time of day ignored). */
export function calendarDaysBetween(to: Date, from: Date): number {
  const a = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
  const b = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  return Math.round((a - b) / 86_400_000);
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}
function isoFromDate(d: Date): string {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
function startOfUTCDay(d: Date): Date {
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
}

/** True iff `jurisdiction` routes to the Virginia holiday list. */
export function usesVirginiaCalendar(jurisdiction: string): boolean {
  const j = jurisdiction.toUpperCase();
  return j === "VA" || j.startsWith("VA-") || j.startsWith("VA_");
}

/** Map a jurisdiction slug to the holiday-set generator. */
function holidaysFor(jurisdiction: string): (year: number) => Set<string> {
  return usesVirginiaCalendar(jurisdiction) ? vaHolidays : federalHolidays;
}

function holidayEntriesFor(jurisdiction: string): (year: number) => HolidayEntry[] {
  return usesVirginiaCalendar(jurisdiction) ? vaHolidayEntries : federalHolidayEntries;
}

/**
 * Names of the holidays on `date` in the jurisdiction's list (usually one;
 * two when observances coincide, e.g. Christmas Eve observed on Dec 25).
 * Empty when `date` is not a listed holiday. Added by this port.
 *
 * @example
 *   holidayNames(new Date('2026-05-25T00:00:00Z'), 'VA') // → ['Memorial Day']
 */
export function holidayNames(date: Date, jurisdiction: string): string[] {
  const key = isoFromDate(date);
  return holidayEntriesFor(jurisdiction)(date.getUTCFullYear())
    .filter(([iso]) => iso === key)
    .map(([, name]) => name);
}

/** `YYYY-MM-DD` for a Date's UTC calendar day. */
export function toIsoDay(date: Date): string {
  return isoFromDate(date);
}

/**
 * True iff `date` is a recognized state/federal holiday for `jurisdiction`.
 *
 * @example
 *   isHoliday(new Date('2026-05-25T00:00:00Z'), 'VA') // → true (Memorial Day)
 */
export function isHoliday(date: Date, jurisdiction: string): boolean {
  const set = holidaysFor(jurisdiction)(date.getUTCFullYear());
  return set.has(isoFromDate(date));
}

/**
 * True iff `date` is a court day for `jurisdiction` — not weekend and
 * not a holiday.
 */
export function isCourtDay(date: Date, jurisdiction: string): boolean {
  const dow = date.getUTCDay();
  if (dow === 0 || dow === 6) return false;
  return !isHoliday(date, jurisdiction);
}

/** Returns `date` if it is itself a court day, otherwise the next court day. */
export function nextCourtDay(date: Date, jurisdiction: string): Date {
  let d = startOfUTCDay(date);
  while (!isCourtDay(d, jurisdiction)) {
    d = addDays(d, 1);
  }
  return d;
}

/** Returns `date` if it is itself a court day, otherwise the previous court day. */
export function previousCourtDay(date: Date, jurisdiction: string): Date {
  let d = startOfUTCDay(date);
  while (!isCourtDay(d, jurisdiction)) {
    d = addDays(d, -1);
  }
  return d;
}

/**
 * Add `days` court days to `date`. Negative `days` walks backward.
 * The starting date itself is not counted; we move to the next court
 * day and then advance.
 *
 * @example
 *   // 2026-05-22 (Fri) + 1 court day, skipping Memorial Day (5/25)
 *   courtDayAdd(new Date('2026-05-22T00:00:00Z'), 1, 'VA')
 *   // → 2026-05-26 (Tue)
 */
export function courtDayAdd(
  date: Date,
  days: number,
  jurisdiction: string,
): Date {
  if (days === 0) return startOfUTCDay(date);
  const step = days > 0 ? 1 : -1;
  let remaining = Math.abs(days);
  let d = startOfUTCDay(date);
  while (remaining > 0) {
    d = addDays(d, step);
    if (isCourtDay(d, jurisdiction)) {
      remaining -= 1;
    }
  }
  return d;
}

/** Add calendar days. Pure date-fns wrapper, included so callers can
 *  reach for one calendar utility import. */
export function calendarDayAdd(date: Date, days: number): Date {
  return addDays(startOfUTCDay(date), days);
}

/** Add months, preserving day-of-month where possible (date-fns rules). */
export function calendarMonthAdd(date: Date, months: number): Date {
  return addMonths(startOfUTCDay(date), months);
}

/** Add years. */
export function calendarYearAdd(date: Date, years: number): Date {
  return addYears(startOfUTCDay(date), years);
}
