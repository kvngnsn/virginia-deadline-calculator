import type { CaseContext } from "../../src/evaluator/applicability.js";
import type { CaseFactsForRules } from "../../src/evaluator/deadlines.js";

/**
 * A pre-litigation negligence case in Fairfax Circuit Court, drafting
 * the complaint, evaluated as of 2026-04-27. Used by tests to exercise
 * the applicability filter and deadline calculator at the same time.
 */
export const fairfaxComplaintContext: CaseContext = {
  jurisdiction: "VA-Fairfax-Cir-19",
  documentType: "complaint",
  phase: "pre_lit",
  asOfDate: new Date(Date.UTC(2026, 3, 27)), // 2026-04-27
};

/** A defendant filing an answer to a served complaint. */
export const fairfaxAnswerContext: CaseContext = {
  jurisdiction: "VA-Fairfax-Cir-19",
  documentType: "answer",
  phase: "lit",
  asOfDate: new Date(Date.UTC(2026, 3, 27)),
};

/**
 * Sample case facts: an injury on 2024-05-22 (within the VA SOL
 * window) and a complaint served on 2026-04-15 (so the responsive-
 * pleading clock is ticking).
 */
export const fairfaxCaseFacts: CaseFactsForRules = {
  jurisdiction: "VA",
  events: [
    { type: "injury", eventDate: new Date(Date.UTC(2024, 4, 22)) },
    {
      type: "service",
      subtype: "complaint",
      eventDate: new Date(Date.UTC(2026, 3, 15)),
    },
  ],
  asOfDate: new Date(Date.UTC(2026, 3, 27)),
};
