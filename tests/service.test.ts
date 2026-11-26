import { describe, it, expect } from "vitest";
import { calc, row, RPD } from "./helpers.js";

describe("service-date-triggered response deadlines", () => {
  it("complaint service starts the 21-day state answer clock only", () => {
    const r = calc({ complaintServed: "2026-04-15" });
    const d = row(r, RPD);
    expect(d.dueDate).toBe("2026-05-06");
    expect(d.citation).toBe("Va. Sup. Ct. R. 3:8");
    expect(d.trigger.key).toBe("complaintServed");
    expect(d.verifyReasons.join(" ")).toContain("waiver-of-service");
    expect(d.ruleText).toContain("3:8");
    const ids = r.deadlines.map((x) => x.ruleId);
    expect(ids).not.toContain("US-FRCP-12-A-RESPONSIVE-PLEADING");
    expect(ids).not.toContain("VA-RULE-4.8-INTERROGATORY-RESPONSE");
  });

  it("federal court uses Fed. R. Civ. P. 12(a) instead of Rule 3:8", () => {
    const r = calc({ complaintServed: "2026-04-15", complaintFiled: "2026-04-01" }, { court: "federal-va" });
    expect(r.deadlines.map((x) => x.ruleId)).toEqual(["US-FRCP-12-A-RESPONSIVE-PLEADING"]);
    expect(r.deadlines[0]!.dueDate).toBe("2026-05-06");
  });

  it("discovery served the same day: each response keys off its own service event", () => {
    const r = calc({
      interrogatoriesServed: "2026-06-01",
      productionRequestServed: "2026-06-01",
      admissionRequestServed: "2026-06-01",
    });
    const rogs = row(r, "VA-RULE-4.8-INTERROGATORY-RESPONSE");
    const rfp = row(r, "VA-RULE-4.9-PRODUCTION-RESPONSE");
    const rfa = row(r, "VA-RULE-4.11-ADMISSION-RESPONSE");
    for (const d of [rogs, rfp, rfa]) expect(d.dueDate).toBe("2026-06-22");
    expect(rogs.trigger.key).toBe("interrogatoriesServed");
    expect(rfp.trigger.key).toBe("productionRequestServed");
    expect(rfa.trigger.key).toBe("admissionRequestServed");
    // Seed vs. official text disagreements are surfaced, not resolved.
    expect(rogs.verifyReasons.join(" ")).toContain("28 days after service of the complaint");
    expect(rfp.verifyReasons.join(" ")).toContain("28 days after service of the complaint");
    expect(rfa.verifyReasons.join(" ")).toContain("28 days after service of the complaint");
    expect(rogs.verifyReasons.join(" ")).toContain("Rule 1:7");
  });

  it("counterclaim reply: 21 days, with the Rule 3:13 vs 3:9(c) citation mismatch flagged", () => {
    const d = row(calc({ counterclaimServed: "2026-06-01" }), "VA-RULE-3.13-COUNTERCLAIM-REPLY");
    expect(d.dueDate).toBe("2026-06-22");
    expect(d.citation).toBe("Va. Sup. Ct. R. 3:13");
    expect(d.verify).toBe(true);
    expect(d.verifyReasons[0]).toContain("Rule 3:9(c)");
  });

  it("service of the complaint does not stand in for discovery service (subtype gate)", () => {
    const r = calc({ complaintServed: "2026-06-01" });
    const needs = r.missing.filter((m) => m.ruleId.startsWith("VA-RULE-4.")).map((m) => m.needs);
    expect(needs.sort()).toEqual(["admissionRequestServed", "interrogatoriesServed", "productionRequestServed"]);
  });

  it("results are sorted by due date", () => {
    const r = calc({ injury: "2025-01-02", complaintServed: "2026-04-15", complaintFiled: "2026-03-01" });
    const dates = r.deadlines.map((d) => d.dueDate);
    expect(dates).toEqual([...dates].sort());
    // RPD 2026-05-06, SOL 2027-01-02, service deadline 2027-03-01.
    expect(r.deadlines.map((d) => d.ruleId)).toEqual([
      RPD,
      "VA-CODE-8.01-243-A-SOL-PI",
      "VA-CODE-8.01-275.1-SERVICE-DEADLINE",
    ]);
  });
});
