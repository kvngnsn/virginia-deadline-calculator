import { expect, it } from "vitest";
import { deadlineSummary, dateKey } from "../src/calculator/summary.js";

// Ported from the source app's docket workspace test (first case).
it("counts only incomplete dates in the next 30 calendar days, including today", () => {
  const dates = [
    { dueDate: "2026-09-20T23:00:00", completed: false },
    { dueDate: "2026-09-21T00:00:00", completed: false },
    { dueDate: "2026-09-22", completed: true },
    { dueDate: "2026-10-20", completed: false },
    { dueDate: "2026-10-21", completed: false },
  ];
  expect(deadlineSummary(dates, "2026-09-21")).toEqual({
    upcomingDeadlineCount: 2,
    nextDeadline: "2026-09-21T00:00:00",
  });
});

it("returns null next deadline when nothing is upcoming", () => {
  expect(deadlineSummary([{ dueDate: "2020-01-01", completed: false }], "2026-09-21")).toEqual({
    upcomingDeadlineCount: 0,
    nextDeadline: null,
  });
  expect(dateKey("2026-09-21T23:59:00Z")).toBe("2026-09-21");
});
