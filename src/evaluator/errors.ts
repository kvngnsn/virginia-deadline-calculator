/**
 * Errors surfaced by the evaluator. The evaluator never throws — every
 * problem is captured as an EvalError record so callers can present a
 * complete report ("the SOL deadline could not be computed because the
 * injury event is missing") instead of a single first-failure abort.
 */
export type EvalErrorKind =
  | "missing_fact"
  | "unparseable_date"
  | "unsupported_category"
  | "invalid_condition";

export interface EvalError {
  ruleId: string;
  kind: EvalErrorKind;
  message: string;
}

export function evalError(
  ruleId: string,
  kind: EvalErrorKind,
  message: string,
): EvalError {
  return { ruleId, kind, message };
}
