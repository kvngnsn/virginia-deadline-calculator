import { describe, it, expect } from "vitest";
import {
  buildSatisfactionSchema,
  validateSatisfactionResponse,
  filterApplicableRules,
} from "../src/evaluator/index.js";
import {
  vaRulesSample,
  fairfaxComplaintContext,
} from "./fixtures/index.js";

const applicable = filterApplicableRules(vaRulesSample, fairfaxComplaintContext);

describe("buildSatisfactionSchema", () => {
  it("constrains ruleEvaluations.length to applicableRules.length", () => {
    const schema = buildSatisfactionSchema(applicable);
    expect(applicable.length).toBeGreaterThan(0);
    expect(schema.properties.ruleEvaluations.minItems).toBe(applicable.length);
    expect(schema.properties.ruleEvaluations.maxItems).toBe(applicable.length);
  });

  it("constrains ruleId to the enum of applicable rule ids", () => {
    const schema = buildSatisfactionSchema(applicable);
    expect(
      schema.properties.ruleEvaluations.items.properties.ruleId.enum,
    ).toEqual(applicable.map((r) => r.id));
  });

  it("constrains outcome to the three permitted values", () => {
    const schema = buildSatisfactionSchema(applicable);
    expect(
      schema.properties.ruleEvaluations.items.properties.outcome.enum,
    ).toEqual(["satisfied", "satisfied_with_note", "inapplicable"]);
  });
});

describe("validateSatisfactionResponse", () => {
  type Eval = {
    ruleId: string;
    outcome: "satisfied" | "satisfied_with_note" | "inapplicable";
    reasoning: string;
    whereSatisfied?: string;
  };
  function validResponse(): { ruleEvaluations: Eval[] } {
    return {
      ruleEvaluations: applicable.map(
        (r): Eval => ({
          ruleId: r.id,
          outcome: "satisfied",
          reasoning: "Documented compliance.",
          whereSatisfied: "section_count_one, paragraphs 1-5",
        }),
      ),
    };
  }

  it("accepts a complete, well-formed response covering every applicable rule", () => {
    const v = validateSatisfactionResponse(applicable, validResponse());
    expect(v.valid).toBe(true);
    expect(v.missing).toEqual([]);
    expect(v.unexpected).toEqual([]);
    expect(v.duplicates).toEqual([]);
    expect(v.errors).toEqual([]);
  });

  it("flags a response that omits a rule", () => {
    const r = validResponse();
    const dropped = r.ruleEvaluations.shift()!;
    const v = validateSatisfactionResponse(applicable, r);
    expect(v.valid).toBe(false);
    expect(v.missing).toEqual([dropped.ruleId]);
  });

  it("flags a response with an unexpected rule_id", () => {
    const r = validResponse();
    r.ruleEvaluations[0]!.ruleId = "NOT-A-REAL-RULE";
    const v = validateSatisfactionResponse(applicable, r);
    expect(v.valid).toBe(false);
    expect(v.unexpected).toContain("NOT-A-REAL-RULE");
    expect(v.missing).toContain(applicable[0]!.id);
  });

  it("flags a duplicated rule_id", () => {
    const r = validResponse();
    r.ruleEvaluations.push({
      ...r.ruleEvaluations[0]!,
      reasoning: "duplicate",
    });
    const v = validateSatisfactionResponse(applicable, r);
    expect(v.valid).toBe(false);
    expect(v.duplicates).toContain(applicable[0]!.id);
  });

  it("flags a 'satisfied' entry that omits whereSatisfied", () => {
    const r = validResponse();
    delete (r.ruleEvaluations[0] as { whereSatisfied?: string }).whereSatisfied;
    const v = validateSatisfactionResponse(applicable, r);
    expect(v.valid).toBe(false);
    expect(
      v.errors.some(
        (e) =>
          e.ruleId === applicable[0]!.id && e.kind === "invalid_condition",
      ),
    ).toBe(true);
  });

  it("permits 'inapplicable' entries to omit whereSatisfied", () => {
    const r = validResponse();
    r.ruleEvaluations[0]!.outcome = "inapplicable";
    delete (r.ruleEvaluations[0] as { whereSatisfied?: string }).whereSatisfied;
    const v = validateSatisfactionResponse(applicable, r);
    expect(v.valid).toBe(true);
  });

  it("rejects a totally malformed response with a single root error", () => {
    const v = validateSatisfactionResponse(applicable, "not an object" as unknown);
    expect(v.valid).toBe(false);
    expect(v.errors).toHaveLength(1);
    expect(v.errors[0]!.kind).toBe("invalid_condition");
  });
});
