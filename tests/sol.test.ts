import { describe, it, expect } from "vitest";
import { calc, row, SOL_PI } from "./helpers.js";

describe("2-year personal-injury statute of limitations (Va. Code § 8.01-243(A))", () => {
  it("injury 2024-05-22 → due 2026-05-22 (Friday), 25 days after an as-of of 2026-04-27", () => {
    const d = row(calc({ injury: "2024-05-22" }), SOL_PI);
    expect(d.dueDate).toBe("2026-05-22");
    expect(d.weekday).toBe("Friday");
    expect(d.daysRemaining).toBe(25);
    expect(d.isOverdue).toBe(false);
    expect(d.citation).toBe("Va. Code § 8.01-243(A)");
    expect(d.trigger).toEqual({ key: "injury", label: "Date of injury", date: "2024-05-22" });
    expect(d.howComputed).toContain("Date of injury 2024-05-22 plus 2 years = 2026-05-22 (Fri).");
    expect(d.rounding).toBe("none");
    expect(d.verify).toBe(false);
    expect(d.notes.join(" ")).toContain("8.01-229(A)(1)");
  });

  it("marks a past SOL as overdue", () => {
    const d = row(calc({ injury: "2023-01-10" }), SOL_PI);
    expect(d.dueDate).toBe("2025-01-10");
    expect(d.isOverdue).toBe(true);
    expect(d.daysRemaining).toBeLessThan(0);
  });

  it("does not roll a Saturday SOL date (source rounding: none) but flags Va. Code § 1-210(C)", () => {
    // 2026-05-23 is a Saturday; Monday 2026-05-25 is Memorial Day.
    const d = row(calc({ injury: "2024-05-23" }), SOL_PI);
    expect(d.dueDate).toBe("2026-05-23");
    expect(d.roundingApplied).toBeNull();
    expect(d.verify).toBe(true);
    const reason = d.verifyReasons.join(" ");
    expect(reason).toContain("§ 1-210(C)");
    expect(reason).toContain("2026-05-26");
  });

  it("leap day: injury 2024-02-29 → 2026-02-28 (end-of-month clamp, as date-fns did in the source)", () => {
    expect(row(calc({ injury: "2024-02-29" }), SOL_PI).dueDate).toBe("2026-02-28");
  });

  it("wrongful death runs 2 years from death; a Sunday + observed holiday note names the next court day", () => {
    // 2027-07-04 is a Sunday; Monday 2027-07-05 is the observed Independence Day.
    const d = row(calc({ death: "2025-07-04" }), "VA-CODE-8.01-244-SOL-WRONGFUL-DEATH");
    expect(d.dueDate).toBe("2027-07-04");
    expect(d.verifyReasons.join(" ")).toContain("2027-07-06");
    expect(d.verifyReasons.join(" ")).toContain("§ 8.01-243.2");
  });

  it("medical malpractice date fires the med-mal SOL; the PI SOL (no subtype) also matches it, as in the source", () => {
    const r = calc({ medicalMalpracticeAct: "2025-03-10" });
    expect(row(r, "VA-CODE-8.01-243.1-SOL-MEDMAL").dueDate).toBe("2027-03-10");
    const pi = row(r, SOL_PI);
    expect(pi.dueDate).toBe("2027-03-10");
    expect(pi.trigger.key).toBe("medicalMalpracticeAct");
  });

  it("a plain injury date does not fire the med-mal SOL (subtype-constrained)", () => {
    const r = calc({ injury: "2025-03-10" });
    expect(r.deadlines.map((d) => d.ruleId)).not.toContain("VA-CODE-8.01-243.1-SOL-MEDMAL");
    expect(r.missing.find((m) => m.ruleId === "VA-CODE-8.01-243.1-SOL-MEDMAL")?.needs).toBe("medicalMalpracticeAct");
  });

  it("lists the minority/incapacity tolling rule as a manual entry", () => {
    const r = calc({ injury: "2025-03-10" });
    expect(r.manual).toHaveLength(1);
    expect(r.manual[0]!.ruleId).toBe("VA-CODE-8.01-229-A-TOLLING-MINORS");
    expect(r.manual[0]!.verifyReasons[0]).toContain("Manual entry required");
  });

  it("asks for the injury date when it is missing", () => {
    const r = calc({});
    expect(r.deadlines).toEqual([]);
    expect(r.missing.find((m) => m.ruleId === SOL_PI)?.needs).toBe("injury");
  });

  it("general district court shows only statutes of limitations", () => {
    const r = calc({ injury: "2025-03-10", complaintServed: "2026-04-15", trial: "2027-03-15" }, { court: "va-gdc" });
    expect(r.deadlines.map((d) => d.ruleId)).toEqual([SOL_PI]);
    expect(r.manual.map((m) => m.ruleId)).toEqual(["VA-CODE-8.01-229-A-TOLLING-MINORS"]);
  });

  it("reports malformed dates instead of throwing", () => {
    const r = calc({ injury: "2025-02-30", death: "soon" });
    expect(r.problems.map((p) => p.key)).toEqual(["injury", "death"]);
    expect(r.deadlines).toEqual([]);
  });

  it("requires a valid asOf (the library never reads the clock)", () => {
    expect(() => calc({}, { asOf: "today" })).toThrow(/asOf/);
  });
});
