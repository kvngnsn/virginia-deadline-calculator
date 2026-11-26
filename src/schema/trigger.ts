import { z } from "zod";

/**
 * What event starts (or is the reference point for) a deadline clock.
 *
 * Three kinds:
 *   - 'event': an event in the case timeline starts the clock. The
 *     evaluator searches case events for a matching `eventType` (and
 *     optionally `eventSubtype`). Most deadline rules use this.
 *   - 'date': the trigger is a specific date field on the case object,
 *     reachable by a dotted path (e.g., 'caseEvent.injury.eventDate').
 *     Used for rules tied to a single anchor date that may not appear
 *     as a discrete event.
 *   - 'manual': the deadline cannot be computed automatically — a human
 *     must enter it. The evaluator surfaces these as "needs manual entry"
 *     rather than computing a due date.
 */
export const RuleTrigger = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("event"),
    /** e.g., 'injury', 'service', 'filing', 'hearing' */
    eventType: z.string().min(1),
    /** Optional secondary discriminator (e.g., 'service.complaint') */
    eventSubtype: z.string().optional(),
  }),
  z.object({
    kind: z.literal("date"),
    /** Dotted path from case context root (e.g., 'parties[0].dateOfBirth'). */
    dateField: z.string().min(1),
  }),
  z.object({
    kind: z.literal("manual"),
    description: z.string().min(1),
  }),
]);
export type RuleTrigger = z.infer<typeof RuleTrigger>;
