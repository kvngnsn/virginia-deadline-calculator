import { describe, it, expect } from "vitest";
import { RULE_TEXT, RULE_REVIEW, vaCoreRules, vaTrialRules, vaDeadlineRules, isDeadlineRule } from "../src/index.js";

/**
 * Cross-check rule data against the official text bundled from the source
 * rulebook. Agreements are asserted; known disagreements are asserted to be
 * surfaced as "verify" notes (never silently fixed).
 */
const norm = (s: string) => s.replace(/\s+/g, " ").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').trim();
const text = (id: string) => norm(RULE_TEXT[id]!.text);
const notes = (id: string) => RULE_REVIEW[id]!.verifyNotes.join(" ");
const WORDS: Record<number, string> = { 2: "two", 5: "five" };

describe("trial-date rules are verbatim from the bundled text", () => {
  it.each(vaTrialRules.map((r) => [r.id, r] as const))("%s", (id, rule) => {
    const sources = RULE_REVIEW[id]!.ruleText;
    expect(sources.length).toBeGreaterThan(0);
    const haystack = sources.map(text).join(" ");
    expect(haystack).toContain(norm(rule.description));
    if (!isDeadlineRule(rule)) throw new Error("not a deadline rule");
    const n = rule.structuredRule.timeSpec.amount;
    const d = norm(rule.description);
    expect(d.includes(`${n} days`) || d.includes(`${WORDS[n]} days`) || d.includes(`${WORDS[n]} business days`)).toBe(true);
  });
});

describe("seed periods agree with the bundled rule text", () => {
  it.each([
    ["VA-RULE-3.8-RESPONSIVE-PLEADING", "3:8", "within 21 days after service of the summons and complaint upon that defendant"],
    ["VA-RULE-4.8-INTERROGATORY-RESPONSE", "4:8", "within 21 days after the service of the interrogatories"],
    ["VA-RULE-4.9-PRODUCTION-RESPONSE", "4:9", "within 21 days after the service of the request"],
    ["VA-RULE-4.11-ADMISSION-RESPONSE", "4:11", "within 21 days after service of the request"],
  ])("%s ↔ Rule %s", (id, ruleNo, phrase) => {
    const rule = vaCoreRules.find((r) => r.id === id)!;
    if (!isDeadlineRule(rule)) throw new Error("not a deadline rule");
    expect(rule.structuredRule.timeSpec.amount).toBe(21);
    expect(text(ruleNo)).toContain(phrase);
  });
});

describe("seed vs. bundled text disagreements are reported", () => {
  it("Rule 3:13 is Third-Party Practice; the counterclaim response text is Rule 3:9(c)", () => {
    expect(RULE_TEXT["3:13"]!.title).toBe("Third-Party Practice");
    expect(text("3:9")).toContain("The plaintiff must file pleadings in response to such counterclaim within 21 days after it is served.");
    expect(notes("VA-RULE-3.13-COUNTERCLAIM-REPLY")).toContain("Citation mismatch");
  });

  it.each([
    ["VA-RULE-4.8-INTERROGATORY-RESPONSE", "4:8", "within 28 days after service of the complaint upon that defendant"],
    ["VA-RULE-4.9-PRODUCTION-RESPONSE", "4:9", "within 28 days after service of the complaint upon that defendant"],
    ["VA-RULE-4.11-ADMISSION-RESPONSE", "4:11", "28 days after service of the complaint upon him"],
  ])("%s: defendant's 28-day period (Rule %s) is flagged", (id, ruleNo, phrase) => {
    expect(text(ruleNo)).toContain(phrase);
    expect(notes(id)).toContain(phrase);
  });

  it("Rule 3:8's 60/90-day waiver periods are flagged", () => {
    expect(text("3:8")).toContain("within 60 days after the date when the request for waiver was sent");
    expect(notes("VA-RULE-3.8-RESPONSIVE-PLEADING")).toContain("60 days");
  });

  it("Rule 1:7 day-additions are flagged on rules that run from service on counsel", () => {
    expect(text("1:7")).toContain("three days will be added to the prescribed time if the paper is served by mail");
    for (const id of ["VA-RULE-4.8-INTERROGATORY-RESPONSE", "VA-RULE-4.9-PRODUCTION-RESPONSE", "VA-RULE-4.11-ADMISSION-RESPONSE", "VA-RULE-3.13-COUNTERCLAIM-REPLY"]) {
      expect(notes(id)).toContain("Rule 1:7");
    }
  });
});

describe("review metadata", () => {
  it("every ruleText key exists in RULE_TEXT", () => {
    for (const id of vaDeadlineRules.map((r) => r.id)) {
      for (const key of RULE_REVIEW[id]!.ruleText) expect(RULE_TEXT[key], `${id} → ${key}`).toBeDefined();
    }
  });
});
