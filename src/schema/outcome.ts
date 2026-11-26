import { z } from "zod";

/**
 * One satisfaction record for one rule, as emitted by the LLM during
 * document generation (a "Y/N" enforcement record proving the model
 * considered each applicable rule).
 *
 * - 'satisfied': the rule applies and the document complies. `whereSatisfied`
 *   must point to the part of the document that demonstrates compliance
 *   (e.g., "section II.B paragraph 3").
 * - 'satisfied_with_note': complies, but flags a caveat the human reviewer
 *   should see (e.g., "21 days assumed — confirm service date").
 * - 'inapplicable': the rule was filtered in, but on closer inspection of
 *   the case facts it does not actually apply. The model must justify in
 *   `reasoning`.
 */
export const Outcome = z.object({
  ruleId: z.string().min(1),
  outcome: z.enum(["satisfied", "satisfied_with_note", "inapplicable"]),
  reasoning: z.string().min(1),
  whereSatisfied: z.string().optional(),
});
export type Outcome = z.infer<typeof Outcome>;

/** A complete satisfaction submission — one Outcome per applicable rule. */
export const SatisfactionResponse = z.object({
  ruleEvaluations: z.array(Outcome),
});
export type SatisfactionResponse = z.infer<typeof SatisfactionResponse>;
