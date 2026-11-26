import { describe, it, expect } from "vitest";
import {
  isHoliday,
  isCourtDay,
  nextCourtDay,
  previousCourtDay,
  courtDayAdd,
  vaHolidays,
  federalHolidays,
} from "../src/calendar/index.js";

function utc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}
function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

describe("federal vs VA holiday lists", () => {
  it("VA includes Lee-Jackson Day (state) and federal does not", () => {
    const va = vaHolidays(2026);
    const fed = federalHolidays(2026);
    // Lee-Jackson 2026 = 3rd Friday in January = 2026-01-16
    expect(va.has("2026-01-16")).toBe(true);
    expect(fed.has("2026-01-16")).toBe(false);
  });

  it("VA includes day after Thanksgiving 2026 (Nov 27)", () => {
    const va = vaHolidays(2026);
    expect(va.has("2026-11-27")).toBe(true);
  });

  it("VA includes Christmas Eve, federal does not", () => {
    expect(vaHolidays(2026).has("2026-12-24")).toBe(true);
    expect(federalHolidays(2026).has("2026-12-24")).toBe(false);
  });

  it("Memorial Day 2026 (May 25) is a holiday in both calendars", () => {
    expect(federalHolidays(2026).has("2026-05-25")).toBe(true);
    expect(vaHolidays(2026).has("2026-05-25")).toBe(true);
  });
});

describe("isHoliday / isCourtDay", () => {
  it("Memorial Day 2026 is not a court day in VA", () => {
    expect(isHoliday(utc(2026, 5, 25), "VA")).toBe(true);
    expect(isCourtDay(utc(2026, 5, 25), "VA")).toBe(false);
  });

  it("Lee-Jackson Day 2026 is a VA holiday but a federal court day", () => {
    expect(isHoliday(utc(2026, 1, 16), "VA")).toBe(true);
    expect(isHoliday(utc(2026, 1, 16), "FEDERAL")).toBe(false);
    expect(isCourtDay(utc(2026, 1, 16), "VA")).toBe(false);
    expect(isCourtDay(utc(2026, 1, 16), "FEDERAL")).toBe(true);
  });

  it("Jan 1 2026 (Thursday) is not a court day", () => {
    expect(isCourtDay(utc(2026, 1, 1), "VA")).toBe(false);
    expect(isCourtDay(utc(2026, 1, 1), "FEDERAL")).toBe(false);
  });

  it("a regular Wednesday is a court day", () => {
    expect(isCourtDay(utc(2026, 4, 22), "VA")).toBe(true);
  });

  it("Saturday and Sunday are never court days", () => {
    // 2026-04-25 Sat, 2026-04-26 Sun
    expect(isCourtDay(utc(2026, 4, 25), "VA")).toBe(false);
    expect(isCourtDay(utc(2026, 4, 26), "VA")).toBe(false);
  });
});

describe("nextCourtDay / previousCourtDay", () => {
  it("nextCourtDay(Jan 1 2026, VA) === 2026-01-02 (Friday)", () => {
    expect(isoDay(nextCourtDay(utc(2026, 1, 1), "VA"))).toBe("2026-01-02");
  });

  it("nextCourtDay returns the date itself if it is already a court day", () => {
    expect(isoDay(nextCourtDay(utc(2026, 4, 22), "VA"))).toBe("2026-04-22");
  });

  it("nextCourtDay rolls a Saturday to Monday across a holiday-free weekend", () => {
    // 2026-04-25 Sat → 2026-04-27 Mon
    expect(isoDay(nextCourtDay(utc(2026, 4, 25), "VA"))).toBe("2026-04-27");
  });

  it("previousCourtDay rolls a Sunday back to Friday", () => {
    // 2026-04-26 Sun → 2026-04-24 Fri
    expect(isoDay(previousCourtDay(utc(2026, 4, 26), "VA"))).toBe("2026-04-24");
  });
});

describe("courtDayAdd", () => {
  it("VA: Friday + 1 court day = Monday (skipping the weekend)", () => {
    // 2026-04-24 Fri → 2026-04-27 Mon
    expect(isoDay(courtDayAdd(utc(2026, 4, 24), 1, "VA"))).toBe("2026-04-27");
  });

  it("VA: Friday May 22 + 1 court day = Tuesday May 26 (skipping weekend + Memorial Day)", () => {
    // Memorial Day 2026 = May 25 (Mon)
    // Fri 5/22 → Sat 5/23 → Sun 5/24 → Mon 5/25 (holiday) → Tue 5/26 ✓
    expect(isoDay(courtDayAdd(utc(2026, 5, 22), 1, "VA"))).toBe("2026-05-26");
  });

  it("court days = 0 returns the same date (normalized to UTC midnight)", () => {
    expect(isoDay(courtDayAdd(utc(2026, 4, 22), 0, "VA"))).toBe("2026-04-22");
  });
});
