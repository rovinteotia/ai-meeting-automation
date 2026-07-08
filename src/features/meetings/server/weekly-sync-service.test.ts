import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OutlookEvent } from "@/features/meetings/types";
import { syncWeeklyTranscriptsToOneNote } from "./weekly-sync-service";
import { getWeeklyCalendarMeetings } from "./weekly-calendar-service";
import { getRecentTranscriptInsights } from "./transcript-insight-store";
import { processAndPublishWeek } from "./week-sync-pipeline";

vi.mock("@/features/onenote/server/onenote-runtime-cache", () => ({
  clearOneNoteRuntimeCache: vi.fn(),
}));

vi.mock("./weekly-calendar-service", () => ({
  getWeeklyCalendarMeetings: vi.fn(),
}));

vi.mock("./transcript-insight-store", () => ({
  getRecentTranscriptInsights: vi.fn(),
}));

vi.mock("./weekly-transcript-aggregation", () => ({
  getWeeklyInsightKey: vi.fn((joinUrl: string, startTime: string, endTime: string) =>
    `${joinUrl}|${startTime}|${endTime}`
  ),
}));

vi.mock("./week-sync-pipeline", () => ({
  INTER_WEEK_DELAY_CACHED_MS: 0,
  INTER_WEEK_DELAY_MS: 0,
  sleep: vi.fn(() => Promise.resolve()),
  processAndPublishWeek: vi.fn((input) =>
    Promise.resolve({
      pageTitle: input.segment.pageTitle,
      monthLabel: input.segment.monthLabel,
      sectionName: input.sectionName,
      seriesKey: input.seriesKey,
      status: "created",
      meetingCount: input.meetings.length,
      summaryCount: input.meetings.length,
    })
  ),
}));

function meeting(id: string, date: string): OutlookEvent {
  return {
    id,
    subject: "AgenticAi Team Daily Sync New Invite",
    seriesMasterId: "agentic-series",
    start: { dateTime: `${date}T09:00:00.000Z`, timeZone: "UTC" },
    end: { dateTime: `${date}T09:30:00.000Z`, timeZone: "UTC" },
    isOnlineMeeting: true,
    onlineMeetingProvider: "teamsForBusiness",
    onlineMeeting: { joinUrl: `https://teams.example/${id}` },
  };
}

describe("syncWeeklyTranscriptsToOneNote", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-07-07T12:00:00.000Z"));
    vi.mocked(getRecentTranscriptInsights).mockResolvedValue([]);
    vi.mocked(getWeeklyCalendarMeetings).mockResolvedValue([
      meeting("june-week-1", "2026-06-01"),
      meeting("june-week-2", "2026-06-08"),
      meeting("june-week-3", "2026-06-15"),
      meeting("june-week-4", "2026-06-22"),
      meeting("june-week-5", "2026-06-29"),
      meeting("july-week-1", "2026-07-01"),
    ]);
    vi.mocked(processAndPublishWeek).mockClear();
  });

  it("syncs every completed unpublished week from June Week 1 through July Week 1", async () => {
    const result = await syncWeeklyTranscriptsToOneNote("token", "achman@example.com");

    expect(result.success).toBe(true);
    expect(result.segments.map((segment) => segment.pageTitle)).toEqual([
      "June - Week 1",
      "June - Week 2",
      "June - Week 3",
      "June - Week 4",
      "June - Week 5",
      "July - Week 1",
    ]);
    expect(vi.mocked(processAndPublishWeek).mock.calls).toHaveLength(6);
  });
});
