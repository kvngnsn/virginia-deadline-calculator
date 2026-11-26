import { z } from "zod";

/**
 * Output of the deadline evaluator: a single computed due date for one
 * deadline-category rule, given a case's events.
 *
 * `daysRemaining` is computed against an explicit `asOfDate` — the
 * evaluator never reads the system clock so its output is fully
 * deterministic and snapshot-testable.
 */
export const Deadline = z.object({
  ruleId: z.string().min(1),
  citation: z.string().min(1),
  jurisdiction: z.string().min(1),
  description: z.string(),
  dueDate: z.date(),
  daysRemaining: z.number().int(),
  isOverdue: z.boolean(),
  /** What the evaluator anchored the calculation to. */
  calculatedFrom: z.object({
    eventType: z.string(),
    eventDate: z.date(),
    /** Date after raw arithmetic, before any court-day rounding. Added by this port. */
    rawDate: z.date().optional(),
    /** If present, an applied rounding adjustment after raw arithmetic. */
    roundingApplied: z.enum(["next_court_day", "previous_court_day"]).optional(),
  }),
});
export type Deadline = z.infer<typeof Deadline>;
