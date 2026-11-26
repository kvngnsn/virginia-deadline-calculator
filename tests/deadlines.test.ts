import { describe, it, expect } from "vitest";
import {
  computeDeadlines,
  type CaseFactsForRules,
} from "../src/evaluator/index.js";
import type { Rule } from "../src/schema/index.js";
import { vaRulesSample } from "./fixtures/index.js";

const sol = vaRulesSample.find((r) => r.id === "VA-CODE-8.01-243-A-SOL-PI")!;
const responsive = vaRulesSample.find(
  (r) => r.id === "VA-RULE-3.8-RESPONSIVE-PLEADING",
)!;

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

describe("computeDeadlines — VA SOL (Va. Code § 8.01-243(A))", () => {
  it("injury 2024-05-22 → SOL 2026-05-22 (2-year, no rounding)", () => {
    const facts: CaseFactsForRules = {
      jurisdiction: "VA",
      events: [{ type: "injury", eventDate: new Date(Date.UTC(2024, 4, 22)) }],
      asOfDate: new Date(Date.UTC(2026, 3, 27)),
    };
    const result = computeDeadlines([sol], facts);
    expect(result.errors).toEqual([]);
    expect(result.deadlines).toHaveLength(1);
    const d = result.deadlines[0]!;
    expect(isoDay(d.dueDate)).toBe("2026-05-22");
    expect(d.ruleId).toBe("VA-CODE-8.01-243-A-SOL-PI");
    expect(d.calculatedFrom.eventType).toBe("injury");
    expect(isoDay(d.calculatedFrom.eventDate)).toBe("2024-05-22");
    expect(d.isOverdue).toBe(false);
    // 2026-04-27 → 2026-05-22 = 25 days remaining
    expect(d.daysRemaining).toBe(25);
  });

  it("emits a missing_fact error when the trigger event is absent", () => {
    const facts: CaseFactsForRules = {
      jurisdiction: "VA",
      events: [],
      asOfDate: new Date(Date.UTC(2026, 3, 27)),
    };
    const result = computeDeadlines([sol], facts);
    expect(result.deadlines).toEqual([]);
    expect(result.errors).toEqual([
      {
        ruleId: "VA-CODE-8.01-243-A-SOL-PI",
        kind: "missing_fact",
        message: "No 'injury' event found in case facts.",
      },
    ]);
  });
});

describe("computeDeadlines — Va. Sup. Ct. R. 3:8 (21-day responsive pleading)", () => {
  it("service 2026-04-15 (Wed) → answer due 2026-05-06 (Wed, no rounding needed)", () => {
    const facts: CaseFactsForRules = {
      jurisdiction: "VA",
      events: [
        {
          type: "service",
          subtype: "complaint",
          eventDate: new Date(Date.UTC(2026, 3, 15)),
        },
      ],
      asOfDate: new Date(Date.UTC(2026, 3, 27)),
    };
    const result = computeDeadlines([responsive], facts);
    expect(result.errors).toEqual([]);
    expect(result.deadlines).toHaveLength(1);
    const d = result.deadlines[0]!;
    expect(isoDay(d.dueDate)).toBe("2026-05-06");
    expect(d.calculatedFrom.roundingApplied).toBeUndefined();
  });

  it("service 2026-04-18 (Sat) → +21 days lands on Saturday 2026-05-09 → rolls to Monday 2026-05-11", () => {
    const facts: CaseFactsForRules = {
      jurisdiction: "VA",
      events: [
        {
          type: "service",
          subtype: "complaint",
          eventDate: new Date(Date.UTC(2026, 3, 18)),
        },
      ],
      asOfDate: new Date(Date.UTC(2026, 3, 27)),
    };
    const result = computeDeadlines([responsive], facts);
    expect(result.errors).toEqual([]);
    const d = result.deadlines[0]!;
    expect(isoDay(d.dueDate)).toBe("2026-05-11");
    expect(d.calculatedFrom.roundingApplied).toBe("next_court_day");
  });

  it("service 2026-05-04 (Mon) → +21 days lands on Memorial Day 2026-05-25 → rolls to 2026-05-26", () => {
    const facts: CaseFactsForRules = {
      jurisdiction: "VA",
      events: [
        {
          type: "service",
          subtype: "complaint",
          eventDate: new Date(Date.UTC(2026, 4, 4)),
        },
      ],
      asOfDate: new Date(Date.UTC(2026, 3, 27)),
    };
    const result = computeDeadlines([responsive], facts);
    expect(result.errors).toEqual([]);
    const d = result.deadlines[0]!;
    expect(isoDay(d.dueDate)).toBe("2026-05-26");
    expect(d.calculatedFrom.roundingApplied).toBe("next_court_day");
  });
});

describe("computeDeadlines — surfaces non-deadline rules correctly", () => {
  it("silently skips formatting rules in a mixed list", () => {
    const formattingOnly = vaRulesSample.filter(
      (r) => r.id === "VA-FAIRFAX-CIR-19-COMPLAINT-PAGES",
    );
    const facts: CaseFactsForRules = {
      jurisdiction: "VA",
      events: [],
      asOfDate: new Date(Date.UTC(2026, 3, 27)),
    };
    const result = computeDeadlines(formattingOnly, facts);
    expect(result.deadlines).toEqual([]);
    expect(result.errors).toEqual([]);
  });

  it("routes a manual-trigger deadline rule to manualEntryRequired", () => {
    const manualRule: Rule = {
      ...sol,
      id: "TEST-MANUAL-DEADLINE",
      structuredRule: {
        category: "STATUTE_OF_LIMITATIONS",
        trigger: {
          kind: "manual",
          description: "User must enter the date the cause of action accrued.",
        },
        timeSpec: {
          amount: 2,
          unit: "years",
          direction: "after",
          rounding: "none",
        },
        extensions: [],
      },
    };
    const facts: CaseFactsForRules = {
      jurisdiction: "VA",
      events: [],
      asOfDate: new Date(Date.UTC(2026, 3, 27)),
    };
    const result = computeDeadlines([manualRule], facts);
    expect(result.deadlines).toEqual([]);
    expect(result.manualEntryRequired).toEqual([
      {
        ruleId: "TEST-MANUAL-DEADLINE",
        description: "User must enter the date the cause of action accrued.",
      },
    ]);
  });
});
