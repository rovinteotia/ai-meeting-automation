import { vi, describe, it, expect, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));

import { processAndPublishWeek } from "./week-sync-pipeline";
import * as weeklyTranscriptStore from "@/features/meetings/server/weekly-transcript-store";
import * as onenoteTranscriptService from "@/features/onenote/server/onenote-transcript-service";
import * as weeklyItemFanout from "@/features/meetings/server/weekly-item-fanout";

vi.mock("@/shared/config/constants", () => ({
  APP_CONFIG: {
    ONENOTE_PUBLISHING_ENABLED: true,
  },
}));

vi.mock("@/features/onenote/server/onenote-transcript-service");
vi.mock("@/features/meetings/server/weekly-transcript-store", () => ({
  getWeeklyTranscriptSummaryByKey: vi.fn(),
  upsertWeeklyTranscriptSummary: vi.fn().mockResolvedValue({ 
    id: "db-id-1",
    series_key: "series1",
    page_title: "June - Week 1",
    action_items: [],
    risk_items: [],
    decision_items: [],
    follow_up_activities: [],
  }),
}));
vi.mock("@/features/meetings/server/weekly-item-fanout", () => ({
  fanoutWeeklyItems: vi.fn(),
}));
vi.mock("@/features/meetings/server/weekly-meeting-summaries", () => ({
  getWeeklyMeetingSummarySources: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/features/meetings/server/weekly-transcript-aggregation", () => ({
  generateWeeklyRollupInsight: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/features/onenote/lib/onenote-html-builder", () => ({
  buildWeekSummaryPageHtml: vi.fn().mockReturnValue("<html><body></body></html>"),
  buildOneNoteHtmlPage: vi.fn().mockReturnValue("<html><body></body></html>"),
}));
vi.mock("@/features/meetings/server/weekly-sync-log", () => ({
  logWeeklySyncEvent: vi.fn(),
}));

describe("processAndPublishWeek idempotency", () => {
  const mockInput = {
    accessToken: "token",
    userEmail: "test@example.com",
    sectionName: "section",
    seriesKey: "series1",
    segment: {
      pageTitle: "June - Week 1",
      monthLabel: "June",
      weekNumber: 1,
      startDate: new Date("2026-06-01"),
      endDate: new Date("2026-06-05"),
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    meetings: [{ id: "m1", start: { dateTime: "2026-06-02T10:00:00Z" } } as any],
    insightByKey: new Map(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return skipped if page exists with status published", async () => {
    vi.mocked(weeklyTranscriptStore.getWeeklyTranscriptSummaryByKey).mockResolvedValue({
      id: "page1",
      status: "published",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    const result = await processAndPublishWeek(mockInput);

    expect(result.status).toBe("skipped");
    expect(onenoteTranscriptService.publishWeeklyTranscriptToOneNote).not.toHaveBeenCalled();
    expect(weeklyTranscriptStore.upsertWeeklyTranscriptSummary).not.toHaveBeenCalled();
  });

  it("should overwrite if page exists but contains placeholder content", async () => {
    vi.mocked(weeklyTranscriptStore.getWeeklyTranscriptSummaryByKey).mockResolvedValue({
      id: "page1",
      status: "placeholder",
      onenote_page_id: "oneNoteId123",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    const result = await processAndPublishWeek(mockInput);

    expect(result.status).toBe("created");
    expect(onenoteTranscriptService.publishWeeklyTranscriptToOneNote).toHaveBeenCalledWith(
      "token",
      "section",
      "June - Week 1",
      "<html><body></body></html>",
      "oneNoteId123",
      undefined
    );
    expect(weeklyTranscriptStore.upsertWeeklyTranscriptSummary).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "published",
      })
    );
    expect(weeklyItemFanout.fanoutWeeklyItems).toHaveBeenCalledWith(
      expect.objectContaining({
        summaryId: "db-id-1",
        seriesKey: "series1",
        pageTitle: "June - Week 1",
        actionItems: [],
        riskItems: [],
        decisionItems: [],
        followUpActivities: [],
      })
    );
  });
});
