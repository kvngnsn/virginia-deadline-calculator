import { describe, it, expect } from "vitest";
import { Rule, RULE_REVIEW, vaCoreRules, vaTrialRules, vaDeadlineRules, isDeadlineRule } from "../src/index.js";

describe("rule data", () => {
  it("ships the 20 seed rules (12 deadline, 8 reference) and 12 trial-date rules", () => {
    expect(vaCoreRules).toHaveLength(20);
    expect(vaCoreRules.filter(isDeadlineRule)).toHaveLength(12);
    expect(vaTrialRules).toHaveLength(12);
    expect(vaDeadlineRules).toHaveLength(24);
  });

  it("every rule parses against the Rule schema", () => {
    for (const r of [...vaCoreRules, ...vaTrialRules]) {
      const parsed = Rule.safeParse(r);
      if (!parsed.success) throw new Error(`${r.id}: ${JSON.stringify(parsed.error.issues)}`);
    }
  });

  it("rule ids are unique", () => {
    const ids = [...vaCoreRules, ...vaTrialRules].map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every deadline rule has exactly one review entry, all unverified", () => {
    const ids = vaDeadlineRules.map((r) => r.id).sort();
    expect(Object.keys(RULE_REVIEW).sort()).toEqual(ids);
    for (const id of ids) expect(RULE_REVIEW[id]!.status).toBe("unverified");
  });

  it("provenance: seed rules are 'seed', trial rules are 'rulebook-text'", () => {
    for (const r of vaCoreRules.filter(isDeadlineRule)) expect(RULE_REVIEW[r.id]!.provenance).toBe("seed");
    for (const r of vaTrialRules) {
      expect(RULE_REVIEW[r.id]!.provenance).toBe("rulebook-text");
      expect(RULE_REVIEW[r.id]!.verifyNotes.length).toBeGreaterThan(0);
    }
  });
});
