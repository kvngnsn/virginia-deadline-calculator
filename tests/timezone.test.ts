import { afterAll, describe, it, expect } from "vitest";
import { calculateDeadlines, courtDayAdd, calendarYearAdd } from "../src/index.js";

/**
 * Results must not depend on the machine's time zone. The source's
 * date-fns helpers ran in local time and drifted a day across DST changes;
 * this port does all date math in UTC. Node applies a new process.env.TZ
 * immediately, so each case reruns under several zones.
 */
const ZONES = ["UTC", "America/New_York", "America/Los_Angeles", "Europe/Berlin", "Pacific/Kiritimati", "Pacific/Pago_Pago"];
const original = process.env.TZ;
afterAll(() => {
  if (original === undefined) delete process.env.TZ;
  else process.env.TZ = original;
});

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

describe.each(ZONES)("TZ=%s", (tz) => {
  it("21 days across the US spring-forward change: 2026-03-01 → 2026-03-22 (Sun) → Mon 2026-03-23", () => {
    process.env.TZ = tz;
    const r = calculateDeadlines({ asOf: "2026-03-01", events: { complaintServed: "2026-03-01" } });
    expect(r.deadlines[0]!.rawDate).toBe("2026-03-22");
    expect(r.deadlines[0]!.dueDate).toBe("2026-03-23");
    expect(r.deadlines[0]!.daysRemaining).toBe(22);
  });

  it("21 days across the EU change and the US fall-back change", () => {
    process.env.TZ = tz;
    const eu = calculateDeadlines({ asOf: "2026-03-20", events: { complaintServed: "2026-03-20" } });
    expect(eu.deadlines[0]!.dueDate).toBe("2026-04-10");
    const us = calculateDeadlines({ asOf: "2026-10-20", events: { complaintServed: "2026-10-20" } });
    expect(us.deadlines[0]!.dueDate).toBe("2026-11-10");
  });

  it("leap-day anniversary clamps to Feb 28; trial minus 30 across DST rolls back correctly", () => {
    process.env.TZ = tz;
    expect(iso(calendarYearAdd(new Date(Date.UTC(2024, 1, 29)), 2))).toBe("2026-02-28");
    expect(iso(courtDayAdd(new Date(Date.UTC(2026, 2, 9)), -2, "VA"))).toBe("2026-03-05");
    const t = calculateDeadlines({ asOf: "2026-01-01", events: { trial: "2026-04-01" } });
    expect(t.deadlines.find((d) => d.ruleId === "VA-UPSO-II-DISCOVERY-COMPLETE")!.dueDate).toBe("2026-03-02");
  });
});
