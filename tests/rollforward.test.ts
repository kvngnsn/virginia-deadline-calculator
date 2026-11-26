import { describe, it, expect } from "vitest";
import { calc, row, RPD } from "./helpers.js";

/**
 * Weekend/holiday roll-forward for "within N days after" deadlines, as
 * implemented by the source calendar's next_court_day rounding (compare
 * Va. Code § 1-210(B)). Uses the 21-day Rule 3:8 period.
 */
describe("weekend and holiday roll-forward", () => {
  it("Saturday → Monday", () => {
    const d = row(calc({ complaintServed: "2026-04-18" }), RPD);
    expect(d.rawDate).toBe("2026-05-09");
    expect(d.dueDate).toBe("2026-05-11");
    expect(d.roundingApplied).toBe("next_court_day");
    expect(d.howComputed).toContain("2026-05-09 Saturday; 2026-05-10 Sunday");
    expect(d.howComputed).toContain("§ 1-210(B)");
  });

  it("Memorial Day → Tuesday", () => {
    const d = row(calc({ complaintServed: "2026-05-04" }), RPD);
    expect(d.rawDate).toBe("2026-05-25");
    expect(d.dueDate).toBe("2026-05-26");
    expect(d.howComputed).toContain("2026-05-25 Memorial Day");
  });

  it("Thanksgiving + the day after (VA) → Monday; federal calendar stops at Friday", () => {
    const va = row(calc({ complaintServed: "2026-11-05" }), RPD);
    expect(va.rawDate).toBe("2026-11-26");
    expect(va.dueDate).toBe("2026-11-30");
    expect(va.howComputed).toContain("2026-11-27 Day after Thanksgiving");

    const fed = row(calc({ complaintServed: "2026-11-05" }, { court: "federal-va" }), "US-FRCP-12-A-RESPONSIVE-PLEADING");
    expect(fed.calendar).toBe("US");
    expect(fed.dueDate).toBe("2026-11-27");
  });

  it("no roll when the date is already a court day", () => {
    const d = row(calc({ complaintServed: "2026-04-15" }), RPD);
    expect(d.dueDate).toBe("2026-05-06");
    expect(d.roundingApplied).toBeNull();
    expect(d.howComputed).toContain("no adjustment");
  });

  it("flags a roll past Lee-Jackson Day (in the source list, not in current § 2.2-3300)", () => {
    // 2026-12-25 + 21 = Fri 2027-01-15 (Lee-Jackson in source) → Sat, Sun, MLK Mon → Tue 2027-01-19.
    const d = row(calc({ complaintServed: "2026-12-25" }), RPD);
    expect(d.dueDate).toBe("2027-01-19");
    expect(d.verify).toBe(true);
    const reasons = d.verifyReasons.join(" ");
    expect(reasons).toContain("Lee-Jackson Day");
    expect(reasons).toContain("the deadline may be 2027-01-15");
  });

  it("flags a roll past Christmas Eve", () => {
    // 2026-12-03 + 21 = Thu 2026-12-24 → Christmas Eve, Christmas, weekend → Mon 2026-12-28.
    const d = row(calc({ complaintServed: "2026-12-03" }), RPD);
    expect(d.dueDate).toBe("2026-12-28");
    expect(d.verifyReasons.join(" ")).toContain("the deadline may be 2026-12-24");
  });

  it("the federal calendar treats Lee-Jackson Day as a court day", () => {
    const d = row(calc({ complaintServed: "2026-12-25" }, { court: "federal-va" }), "US-FRCP-12-A-RESPONSIVE-PLEADING");
    expect(d.dueDate).toBe("2027-01-15");
    expect(d.verify).toBe(false);
  });

  it("flags Election Day, which the source calendar treats as a court day", () => {
    const d = row(calc({ interrogatoriesServed: "2026-10-13" }), "VA-RULE-4.8-INTERROGATORY-RESPONSE");
    expect(d.dueDate).toBe("2026-11-03");
    expect(d.verifyReasons.join(" ")).toContain("Election Day");
  });

  it("flags the observed New Year's holiday the source calendar misses (Jan 1 2028 is a Saturday)", () => {
    const d = row(calc({ complaintServed: "2027-12-10" }), RPD);
    expect(d.dueDate).toBe("2027-12-31");
    expect(d.verifyReasons.join(" ")).toContain("observed New Year's Day");
  });

  it("12-month service deadline rolls a Saturday anniversary to Monday", () => {
    const d = row(calc({ complaintFiled: "2026-01-30" }), "VA-CODE-8.01-275.1-SERVICE-DEADLINE");
    expect(d.rawDate).toBe("2027-01-30");
    expect(d.dueDate).toBe("2027-02-01");
  });
});
