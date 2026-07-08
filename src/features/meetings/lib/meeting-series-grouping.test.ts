import { describe, expect, it } from "vitest";
import type { OutlookEvent } from "@/features/meetings/types";
import { getBusinessWeekSegments } from "@/features/meetings/lib/week-boundaries";
import { buildSeriesWeekWorkItems } from "@/features/meetings/lib/meeting-series-grouping";

function meeting(id: string, subject: string, day: number): OutlookEvent {
  return {
    id,
    subject,
    start: { dateTime: `2026-06-${String(day).padStart(2, "0")}T09:00:00.000Z`, timeZone: "UTC" },
    end: { dateTime: `2026-06-${String(day).padStart(2, "0")}T09:30:00.000Z`, timeZone: "UTC" },
    isOnlineMeeting: true,
    onlineMeetingProvider: "teamsForBusiness",
    onlineMeeting: { joinUrl: `https://teams.example/${id}` },
  };
}

describe("buildSeriesWeekWorkItems", () => {
  it("keeps different meeting series in separate sections for the same week page", () => {
    const segments = getBusinessWeekSegments(
      new Date("2026-06-08T00:00:00.000Z"),
      new Date("2026-06-12T00:00:00.000Z")
    );
    const workItems = buildSeriesWeekWorkItems(
      [
        meeting("agentic-1", "AgenticAi Team Daily Sync New Invite", 8),
        meeting("agentic-2", "AgenticAi Team Daily Sync New Invite", 9),
        meeting("demo-1", "Demo Workspace", 10),
      ],
      segments
    );

    expect(workItems).toHaveLength(2);
    expect(workItems.map((item) => item.sectionName)).toEqual([
      "AgenticAi Team Daily Sync New Invite",
      "Demo Workspace",
    ]);
    expect(workItems.map((item) => item.segment.pageTitle)).toEqual([
      "June - Week 2",
      "June - Week 2",
    ]);
    expect(workItems[0].meetings.map((item) => item.id)).toEqual(["agentic-1", "agentic-2"]);
    expect(workItems[1].meetings.map((item) => item.id)).toEqual(["demo-1"]);
  });

  it("keeps month-boundary weeks as distinct pages within one series", () => {
    const segments = getBusinessWeekSegments(
      new Date("2026-06-29T00:00:00.000Z"),
      new Date("2026-07-10T00:00:00.000Z")
    );
    const workItems = buildSeriesWeekWorkItems(
      [
        meeting("agentic-june", "AgenticAi Team Daily Sync New Invite", 29),
        {
          ...meeting("agentic-july-1", "AgenticAi Team Daily Sync New Invite", 10),
          start: { dateTime: "2026-07-02T09:00:00.000Z", timeZone: "UTC" },
          end: { dateTime: "2026-07-02T09:30:00.000Z", timeZone: "UTC" },
        },
        {
          ...meeting("agentic-july-2", "AgenticAi Team Daily Sync New Invite", 10),
          start: { dateTime: "2026-07-07T09:00:00.000Z", timeZone: "UTC" },
          end: { dateTime: "2026-07-07T09:30:00.000Z", timeZone: "UTC" },
        },
      ],
      segments
    );

    expect(workItems.map((item) => item.segment.pageTitle)).toEqual([
      "June - Week 5",
      "July - Week 1",
      "July - Week 2",
    ]);
    expect(workItems.every((item) => item.sectionName === "AgenticAi Team Daily Sync New Invite")).toBe(true);
  });
});
