import { describe, it, expect } from "vitest";
import {
  Rule,
  RuleCategory,
  RULE_CATEGORIES,
  StructuredRule,
  isDeadlineCategory,
  isPleadingCategory,
  isJurisdictionalCategory,
  isFormattingCategory,
} from "../src/schema/index.js";
import { vaRulesSample } from "./fixtures/index.js";

describe("RuleCategory", () => {
  // Port change: the source enum had 28 values; this port appends
  // PRETRIAL_DEADLINE for trial-date rules, so 28 + 1.
  it("has exactly 28 source values plus PRETRIAL_DEADLINE", () => {
    expect(RULE_CATEGORIES.length).toBe(29);
    expect(RULE_CATEGORIES.slice(0, 28)).not.toContain("PRETRIAL_DEADLINE");
    expect(RULE_CATEGORIES[28]).toBe("PRETRIAL_DEADLINE");
  });

  it("each value parses through the Zod schema", () => {
    for (const c of RULE_CATEGORIES) {
      expect(RuleCategory.parse(c)).toBe(c);
    }
  });

  it("rejects unknown category values", () => {
    expect(() => RuleCategory.parse("UNKNOWN_CATEGORY")).toThrow();
  });

  it("classifies categories into the four families", () => {
    let count = 0;
    for (const c of RULE_CATEGORIES) {
      if (isDeadlineCategory(c)) count++;
      if (isPleadingCategory(c)) count++;
      if (isJurisdictionalCategory(c)) count++;
      if (isFormattingCategory(c)) count++;
    }
    // Each value belongs to exactly one family.
    expect(count).toBe(RULE_CATEGORIES.length);
  });
});

describe("StructuredRule discriminated union", () => {
  it("validates a deadline-category payload", () => {
    const ok = StructuredRule.safeParse({
      category: "STATUTE_OF_LIMITATIONS",
      trigger: { kind: "event", eventType: "injury" },
      timeSpec: {
        amount: 2,
        unit: "years",
        direction: "after",
        rounding: "none",
      },
      extensions: [],
    });
    expect(ok.success).toBe(true);
  });

  it("validates a pleading-element payload", () => {
    const ok = StructuredRule.safeParse({
      category: "ELEMENT_REQUIREMENT",
      requiredElements: ["duty", "breach", "causation", "damages"],
      elementDescriptions: {},
    });
    expect(ok.success).toBe(true);
  });

  it("rejects a deadline payload missing timeSpec", () => {
    const result = StructuredRule.safeParse({
      category: "STATUTE_OF_LIMITATIONS",
      trigger: { kind: "event", eventType: "injury" },
      extensions: [],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown category in structuredRule", () => {
    const result = StructuredRule.safeParse({
      category: "FAKE_CATEGORY",
      requiredElements: ["a"],
      elementDescriptions: {},
    });
    expect(result.success).toBe(false);
  });

  it("formatting-category payloads accept extra fields (catchall)", () => {
    const ok = StructuredRule.safeParse({
      category: "PAGE_LIMITS",
      maxPages: 25,
      unit: "pages",
      requiresLeaveAbove: true,
    });
    expect(ok.success).toBe(true);
  });
});

describe("Rule schema (full)", () => {
  it("parses every fixture rule", () => {
    for (const r of vaRulesSample) {
      const result = Rule.safeParse(r);
      if (!result.success) {
        // Surface the issue if a fixture stops conforming.
        throw new Error(
          `Fixture ${r.id} failed schema parse: ${JSON.stringify(result.error.issues)}`,
        );
      }
    }
  });

  it("rejects a rule whose top-level category mismatches structuredRule.category", () => {
    const sample = vaRulesSample[0]!;
    const broken = { ...sample, category: "PAGE_LIMITS" as const };
    const result = Rule.safeParse(broken);
    expect(result.success).toBe(false);
  });
});
