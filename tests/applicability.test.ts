import { describe, it, expect } from "vitest";
import {
  filterApplicableRules,
  expandJurisdiction,
  type CaseContext,
} from "../src/evaluator/index.js";
import {
  vaRulesSample,
  fairfaxComplaintContext,
  fairfaxAnswerContext,
} from "./fixtures/index.js";
import type { Rule } from "../src/schema/index.js";

describe("expandJurisdiction", () => {
  it("walks segments from narrow to broad", () => {
    expect(expandJurisdiction("VA-Fairfax-Cir-19")).toEqual([
      "VA-Fairfax-Cir-19",
      "VA-Fairfax-Cir",
      "VA-Fairfax",
      "VA",
    ]);
  });
  it("handles a top-level jurisdiction", () => {
    expect(expandJurisdiction("VA")).toEqual(["VA"]);
  });
});

describe("filterApplicableRules", () => {
  it("returns rules with matching jurisdiction (parent or exact) and matching doc type", () => {
    const applicable = filterApplicableRules(
      vaRulesSample,
      fairfaxComplaintContext,
    );
    const ids = applicable.map((r) => r.id).sort();
    // Expected for Fairfax-Cir-19 / complaint / pre_lit:
    //  - SOL (VA, complaint, pre_lit)            ✓
    //  - negligence elements (VA, complaint, pre_lit/lit) ✓
    //  - venue rule (VA, complaint, pre_lit)     ✓
    //  - Fairfax page-limit rule                  ✓
    //  - responsive-pleading is for answer/lit, not complaint/pre_lit ✗
    expect(ids).toEqual(
      [
        "VA-CODE-8.01-243-A-SOL-PI",
        "VA-CODE-8.01-262-VENUE",
        "VA-FAIRFAX-CIR-19-COMPLAINT-PAGES",
        "VA-NEGLIGENCE-ELEMENTS",
      ].sort(),
    );
  });

  it("filters out rules whose document type does not match", () => {
    const applicable = filterApplicableRules(
      vaRulesSample,
      fairfaxAnswerContext,
    );
    // Answer / lit phase: only the responsive-pleading rule applies.
    expect(applicable.map((r) => r.id)).toEqual([
      "VA-RULE-3.8-RESPONSIVE-PLEADING",
    ]);
  });

  it("treats an empty appliesToDocuments as 'all document types'", () => {
    const universalRule: Rule = {
      ...vaRulesSample[0]!,
      id: "TEST-UNIVERSAL-DOCS",
      appliesToDocuments: [],
    };
    const ctx: CaseContext = {
      jurisdiction: "VA",
      documentType: "anything_at_all",
      phase: "pre_lit",
      asOfDate: new Date(Date.UTC(2026, 3, 27)),
    };
    expect(
      filterApplicableRules([universalRule], ctx).map((r) => r.id),
    ).toEqual(["TEST-UNIVERSAL-DOCS"]);
  });

  it("treats an empty phase as 'all phases'", () => {
    const universalRule: Rule = {
      ...vaRulesSample[0]!,
      id: "TEST-UNIVERSAL-PHASE",
      phase: [],
    };
    const ctx: CaseContext = {
      jurisdiction: "VA",
      documentType: "complaint",
      phase: "post_lit",
      asOfDate: new Date(Date.UTC(2026, 3, 27)),
    };
    expect(
      filterApplicableRules([universalRule], ctx).map((r) => r.id),
    ).toEqual(["TEST-UNIVERSAL-PHASE"]);
  });

  it("excludes rules whose effective window has not opened yet", () => {
    const futureRule: Rule = {
      ...vaRulesSample[0]!,
      id: "TEST-FUTURE-EFFECTIVE",
      effectiveFrom: new Date(Date.UTC(2099, 0, 1)),
    };
    expect(
      filterApplicableRules([futureRule], fairfaxComplaintContext),
    ).toEqual([]);
  });

  it("excludes rules whose effective window has closed", () => {
    const expiredRule: Rule = {
      ...vaRulesSample[0]!,
      id: "TEST-EXPIRED",
      effectiveUntil: new Date(Date.UTC(2020, 0, 1)),
    };
    expect(
      filterApplicableRules([expiredRule], fairfaxComplaintContext),
    ).toEqual([]);
  });

  it("excludes rules for an unrelated jurisdiction", () => {
    const mdRule: Rule = {
      ...vaRulesSample[0]!,
      id: "TEST-MD-ONLY",
      jurisdictions: ["MD"],
    };
    expect(
      filterApplicableRules([mdRule], fairfaxComplaintContext),
    ).toEqual([]);
  });
});
