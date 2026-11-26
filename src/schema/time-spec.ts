import { z } from "zod";

/**
 * A time amount + unit + direction, optionally rounded to a court day.
 *
 * Examples:
 *   { amount: 21, unit: 'calendar_days', direction: 'after' }
 *     — 21 calendar days after some trigger event
 *   { amount: 2, unit: 'years', direction: 'after' }
 *     — 2-year statute of limitations
 *   { amount: 7, unit: 'court_days', direction: 'before',
 *       rounding: 'previous_court_day' }
 *     — must serve 7 court days before the hearing, rolling
 *       backward off a weekend/holiday
 */
export const TimeSpec = z.object({
  amount: z.number().int().nonnegative(),
  unit: z.enum(["calendar_days", "court_days", "months", "years"]),
  direction: z.enum(["after", "before", "within"]),
  /**
   * What to do when the computed date lands on a weekend or holiday.
   * - 'next_court_day': roll forward (typical for filing/answer deadlines)
   * - 'previous_court_day': roll backward (typical for "X days before hearing")
   * - 'none': leave the raw date (used for pure SOL where the rule itself
   *           speaks of calendar dates)
   */
  rounding: z
    .enum(["next_court_day", "previous_court_day", "none"])
    .default("none"),
});
export type TimeSpec = z.infer<typeof TimeSpec>;
