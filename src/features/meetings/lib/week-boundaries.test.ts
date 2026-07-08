import { describe, expect, it } from "vitest";
import { getBusinessWeekSegments } from "./week-boundaries";

function utcDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month, day));
}

describe("getBusinessWeekSegments", () => {
  it("splits a continuous business week at a calendar month boundary", () => {
    const segments = getBusinessWeekSegments(
      utcDate(2026, 5, 29),
      utcDate(2026, 6, 3)
    );

    expect(segments).toEqual([
      {
        monthLabel: "June",
        weekNumber: 5,
        startDate: utcDate(2026, 5, 29),
        endDate: utcDate(2026, 5, 30),
        pageTitle: "June - Week 5",
      },
      {
        monthLabel: "July",
        weekNumber: 1,
        startDate: utcDate(2026, 6, 1),
        endDate: utcDate(2026, 6, 3),
        pageTitle: "July - Week 1",
      },
    ]);
  });

  it("omits weekends and starts a new segment on Monday", () => {
    const segments = getBusinessWeekSegments(
      utcDate(2026, 6, 3),
      utcDate(2026, 6, 6)
    );

    expect(segments.map((segment) => segment.pageTitle)).toEqual([
      "July - Week 1",
      "July - Week 2",
    ]);
  });
});
