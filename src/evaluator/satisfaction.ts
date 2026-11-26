import type { Rule } from "../schema/rule.js";
import { SatisfactionResponse } from "../schema/outcome.js";
import type { EvalError } from "./errors.js";
import { evalError } from "./errors.js";

/**
 * A JSON Schema (draft-2020-12 / Anthropic tool-input compatible)
 * describing the shape an LLM must return: exactly one Outcome per
 * applicable rule, no extras, no omissions.
 */
export interface SatisfactionJsonSchema {
  type: "object";
  additionalProperties: false;
  required: ["ruleEvaluations"];
  properties: {
    ruleEvaluations: {
      type: "array";
      minItems: number;
      maxItems: number;
      items: {
        type: "object";
        additionalProperties: false;
        required: ["ruleId", "outcome", "reasoning"];
        properties: {
          ruleId: { type: "string"; enum: string[] };
          outcome: {
            type: "string";
            enum: ["satisfied", "satisfied_with_note", "inapplicable"];
          };
          reasoning: { type: "string"; minLength: 1 };
          whereSatisfied: { type: "string" };
        };
      };
    };
  };
}

/**
 * Build the JSON schema the document-generation prompt must conform to.
 *
 * The schema constrains:
 *   - `ruleEvaluations.length === applicableRules.length` (no missing,
 *     no extra)
 *   - each `rule_id` is one of the applicable rule ids (an `enum`
 *     constraint, so the model can't invent ids)
 *   - `outcome` ∈ {satisfied, satisfied_with_note, inapplicable}
 *   - `reasoning` is non-empty
 *
 * `whereSatisfied` is allowed but not required at the schema level —
 * the harder rule "satisfied entries must include whereSatisfied" is
 * checked by `validateSatisfactionResponse` (some Anthropic schema
 * validators reject conditional `required`).
 *
 * @example
 *   const schema = buildSatisfactionSchema(applicableRules);
 *   // ... pass to Anthropic tool input_schema ...
 */
export function buildSatisfactionSchema(
  applicableRules: Rule[],
): SatisfactionJsonSchema {
  const ids = applicableRules.map((r) => r.id);
  return {
    type: "object",
    additionalProperties: false,
    required: ["ruleEvaluations"],
    properties: {
      ruleEvaluations: {
        type: "array",
        minItems: ids.length,
        maxItems: ids.length,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["ruleId", "outcome", "reasoning"],
          properties: {
            ruleId: { type: "string", enum: ids },
            outcome: {
              type: "string",
              enum: ["satisfied", "satisfied_with_note", "inapplicable"],
            },
            reasoning: { type: "string", minLength: 1 },
            whereSatisfied: { type: "string" },
          },
        },
      },
    },
  };
}

export interface SatisfactionValidation {
  valid: boolean;
  /** Rule ids that should appear in the response but don't. */
  missing: string[];
  /** Rule ids that appear in the response but aren't in the applicable set. */
  unexpected: string[];
  /** Rule ids that appear more than once in the response. */
  duplicates: string[];
  /** Structural / per-entry errors. */
  errors: EvalError[];
}

/**
 * Validate an LLM response against a set of applicable rules.
 *
 * Rules enforced:
 *   - response is shape-valid per Outcome schema
 *   - exactly one entry per applicable rule (no missing / unexpected /
 *     duplicate)
 *   - `outcome === 'satisfied'` entries must populate `whereSatisfied`
 *     (the audit trail requirement; the schema can't express it without
 *     conditional `required` so it's enforced here)
 *
 * @example
 *   const v = validateSatisfactionResponse(applicableRules, llmJson);
 *   if (!v.valid) {
 *     console.error('missing:', v.missing, 'errors:', v.errors);
 *   }
 */
export function validateSatisfactionResponse(
  applicableRules: Rule[],
  response: unknown,
): SatisfactionValidation {
  const expected = new Set(applicableRules.map((r) => r.id));
  const errors: EvalError[] = [];

  const parsed = SatisfactionResponse.safeParse(response);
  if (!parsed.success) {
    return {
      valid: false,
      missing: [...expected],
      unexpected: [],
      duplicates: [],
      errors: [
        evalError(
          "<root>",
          "invalid_condition",
          `Response failed schema parse: ${parsed.error.errors
            .map((e) => `${e.path.join(".")}: ${e.message}`)
            .join("; ")}`,
        ),
      ],
    };
  }

  const seen = new Set<string>();
  const duplicates = new Set<string>();
  const unexpected: string[] = [];

  for (const entry of parsed.data.ruleEvaluations) {
    if (seen.has(entry.ruleId)) duplicates.add(entry.ruleId);
    seen.add(entry.ruleId);
    if (!expected.has(entry.ruleId)) unexpected.push(entry.ruleId);
    if (entry.outcome === "satisfied" && !entry.whereSatisfied) {
      errors.push(
        evalError(
          entry.ruleId,
          "invalid_condition",
          "outcome='satisfied' requires whereSatisfied to be populated.",
        ),
      );
    }
  }

  const missing: string[] = [];
  for (const id of expected) {
    if (!seen.has(id)) missing.push(id);
  }

  const valid =
    missing.length === 0 &&
    unexpected.length === 0 &&
    duplicates.size === 0 &&
    errors.length === 0;
  return {
    valid,
    missing,
    unexpected,
    duplicates: [...duplicates],
    errors,
  };
}
