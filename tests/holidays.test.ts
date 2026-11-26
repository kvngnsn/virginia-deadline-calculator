import { describe, it, expect } from "vitest";
import {
  vaHolidays,
  federalHolidays,
  vaHolidayEntries,
  holidayNames,
  calendarCaveat,
  electionDay,
} from "../src/index.js";

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const valid = (iso: string) => !Number.isNaN(Date.parse(`${iso}T00:00:00Z`)) && new Date(`${iso}T00:00:00Z`).toISOString().startsWith(iso);

describe("holiday names", () => {
  it("every valid date in the VA and federal sets has a name (1990–2060)", () => {
    for (let y = 1990; y <= 2060; y++) {
      for (const iso of vaHolidays(y)) if (valid(iso)) expect(holidayNames(new Date(`${iso}T00:00:00Z`), "VA").length).toBeGreaterThan(0);
      for (const iso of federalHolidays(y)) if (valid(iso)) expect(holidayNames(new Date(`${iso}T00:00:00Z`), "US").length).toBeGreaterThan(0);
    }
  });

  it("names specific days per calendar", () => {
    expect(holidayNames(utc(2026, 5, 25), "VA")).toEqual(["Memorial Day"]);
    expect(holidayNames(utc(2026, 1, 16), "VA")).toEqual(["Lee-Jackson Day"]);
    expect(holidayNames(utc(2026, 1, 16), "US")).toEqual([]);
    expect(holidayNames(utc(2026, 4, 22), "VA")).toEqual([]);
    // 2028: Dec 24 is a Sunday, so Christmas Eve is observed on Monday Dec 25.
    expect(holidayNames(utc(2028, 12, 25), "VA")).toEqual(["Christmas Day", "Christmas Eve"]);
  });

  it("VA list = 11 federal + 3 source-specific entries", () => {
    expect(vaHolidayEntries(2026)).toHaveLength(14);
  });

  it("known source gap kept as-is: observed New Year's (Dec 31) is never listed", () => {
    // Jan 1 2028 is a Saturday. The source emits "2028-01-00" instead of 2027-12-31.
    expect(federalHolidays(2028).has("2028-01-00")).toBe(true);
    expect(federalHolidays(2027).has("2027-12-31")).toBe(false);
    expect(vaHolidays(2027).has("2027-12-31")).toBe(false);
  });
});

describe("calendar caveats (source calendar vs current Va. Code § 2.2-3300)", () => {
  it("Election Day is the Tuesday after the first Monday in November", () => {
    expect(electionDay(2026).toISOString().slice(0, 10)).toBe("2026-11-03");
    expect(electionDay(2027).toISOString().slice(0, 10)).toBe("2027-11-02");
    expect(electionDay(2032).toISOString().slice(0, 10)).toBe("2032-11-02");
  });

  it("flags source-only VA holidays, a missing statutory holiday, and the missing observed New Year", () => {
    expect(calendarCaveat(utc(2027, 1, 15), "VA")?.kind).toBe("source-only-holiday");
    expect(calendarCaveat(utc(2026, 12, 24), "VA")?.kind).toBe("source-only-holiday");
    expect(calendarCaveat(utc(2026, 11, 3), "VA")?.kind).toBe("statutory-holiday-missing");
    expect(calendarCaveat(utc(2027, 12, 31), "VA")?.kind).toBe("observed-new-year-missing");
    expect(calendarCaveat(utc(2027, 12, 31), "US")?.kind).toBe("observed-new-year-missing");
  });

  it("does not flag ordinary days, the federal calendar's VA-only days, or coinciding observances", () => {
    expect(calendarCaveat(utc(2027, 1, 15), "US")).toBeNull();
    expect(calendarCaveat(utc(2026, 11, 3), "US")).toBeNull();
    expect(calendarCaveat(utc(2026, 4, 22), "VA")).toBeNull();
    expect(calendarCaveat(utc(2028, 12, 25), "VA")).toBeNull();
    expect(calendarCaveat(utc(2026, 12, 31), "VA")).toBeNull(); // Jan 1 2027 is a Friday
  });
});
