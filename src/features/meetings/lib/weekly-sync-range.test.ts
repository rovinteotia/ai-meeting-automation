import { describe, expect, it } from "vitest";
import { getCompletedBusinessWeekSegments } from "@/features/meetings/lib/weekly-sync-range";

describe("getCompletedBusinessWeekSegments", () => {
  it("does not include the in-progress business week", () => {
    const segments = getCompletedBusinessWeekSegments(
      new Date("2026-06-29T00:00:00.000Z"),
      new Date("2026-07-07T00:00:00.000Z")
    );

    expect(segments.map((segment) => segment.pageTitle)).toEqual([
      "June - Week 5",
      "July - Week 1",
    ]);
  });

  it("includes the week once its Friday end date has passed", () => {
    const segments = getCompletedBusinessWeekSegments(
      new Date("2026-06-29T00:00:00.000Z"),
      new Date("2026-07-11T00:00:00.000Z")
    );

    expect(segments.map((segment) => segment.pageTitle)).toEqual([
      "June - Week 5",
      "July - Week 1",
      "July - Week 2",
    ]);
  });
});
