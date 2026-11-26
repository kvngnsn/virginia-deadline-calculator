import { describe, it, expect } from "vitest";
import { calc, row } from "./helpers.js";
import { vaTrialRules } from "../src/index.js";

/**
 * Trial-date deadlines from the Uniform Pretrial Scheduling Order text and
 * Rule 1:19 in the bundled rulebook. Trial Monday 2027-03-15.
 */
describe("trial-date-relative deadlines", () => {
  const r = calc({ trial: "2027-03-15" }, { asOf: "2026-11-26" });

  it.each([
    ["VA-UPSO-III-PLAINTIFF-EXPERTS", "2026-12-15", "2026-12-15"],
    ["VA-UPSO-III-DEFENDANT-EXPERTS", "2027-01-14", "2027-01-14"],
    ["VA-UPSO-III-RESPONSIVE-EXPERTS", "2027-01-29", "2027-01-29"],
    ["VA-RULE-1.19-FINAL-PRETRIAL-CONFERENCE", "2027-01-29", "2027-01-29"],
    ["VA-UPSO-II-DISCOVERY-COMPLETE", "2027-02-13", "2027-02-12"],
    ["VA-UPSO-XI-DEPOSITION-DESIGNATIONS", "2027-02-13", "2027-02-12"],
    ["VA-UPSO-V-EXHIBIT-WITNESS-LISTS", "2027-02-28", "2027-02-26"],
    ["VA-UPSO-II-TRIAL-DEPOSITIONS", "2027-02-28", "2027-02-26"],
    ["VA-UPSO-VIII-WITNESS-SUBPOENAS", "2027-03-05", "2027-03-05"],
    ["VA-UPSO-V-EXHIBIT-OBJECTIONS", "2027-03-10", "2027-03-10"],
    ["VA-UPSO-XI-DEPOSITION-ISSUES-HEARD", "2027-03-10", "2027-03-10"],
    ["VA-UPSO-X-JURY-INSTRUCTIONS", "2027-03-11", "2027-03-11"],
  ])("%s: raw %s → due %s", (ruleId, raw, due) => {
    const d = row(r, ruleId);
    expect(d.rawDate).toBe(raw);
    expect(d.dueDate).toBe(due);
    expect(d.trigger.key).toBe("trial");
    expect(d.provenance).toBe("rulebook-text");
    expect(d.verify).toBe(true);
  });

  it("covers every trial rule", () => {
    expect(r.deadlines).toHaveLength(vaTrialRules.length);
  });

  it("weekend dates roll BACK to the previous court day, with a note", () => {
    const d = row(r, "VA-UPSO-V-EXHIBIT-WITNESS-LISTS");
    expect(d.roundingApplied).toBe("previous_court_day");
    expect(d.howComputed).toContain("moved back to 2027-02-26 (Fri)");
    expect(d.verifyReasons.join(" ")).toContain("previous court day");
  });

  it("jury instructions count two court days, skipping Memorial Day", () => {
    // Trial Tue 2026-05-26: Mon 5/25 holiday, weekend → Fri 5/22 (1), Thu 5/21 (2).
    const d = row(calc({ trial: "2026-05-26" }), "VA-UPSO-X-JURY-INSTRUCTIONS");
    expect(d.dueDate).toBe("2026-05-21");
    expect(d.howComputed).toContain("minus 2 court days");
  });

  it("flags a roll-back past Lee-Jackson Day", () => {
    // Trial Mon 2027-01-25 minus 10 days = Fri 2027-01-15 (Lee-Jackson in source) → Thu 2027-01-14.
    const d = row(calc({ trial: "2027-01-25" }), "VA-UPSO-VIII-WITNESS-SUBPOENAS");
    expect(d.dueDate).toBe("2027-01-14");
    expect(d.verifyReasons.join(" ")).toContain("the deadline may be 2027-01-15");
  });

  it("trial rules do not run in general district or federal court", () => {
    expect(calc({ trial: "2027-03-15" }, { court: "va-gdc" }).deadlines).toEqual([]);
    expect(calc({ trial: "2027-03-15" }, { court: "federal-va" }).deadlines).toEqual([]);
  });

  it("without a trial date, every trial rule asks for one", () => {
    const missing = calc({}).missing.filter((m) => m.needs === "trial");
    expect(missing).toHaveLength(vaTrialRules.length);
  });
});
