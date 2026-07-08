import { vi, describe, it, expect, beforeEach } from "vitest";
import { processAndPublishWeek } from "./week-sync-pipeline";
import * as onenoteTranscriptService from "@/features/onenote/server/onenote-transcript-service";
import * as onenotePageService from "@/features/onenote/server/onenote-page-service";

vi.mock("@/features/onenote/server/onenote-transcript-service");
vi.mock("@/features/onenote/server/onenote-page-service");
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
      startDate: new Date("2026-06-01"),
      endDate: new Date("2026-06-05"),
    },
    meetings: [{ id: "m1", start: { dateTime: "2026-06-02T10:00:00Z" } } as any],
    insightByKey: new Map(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return skipped if page exists with real content", async () => {
    vi.mocked(onenoteTranscriptService.getWeeklyTranscriptPageState).mockResolvedValue({
      sectionId: "sec1",
      existingPage: { id: "page1" } as any,
    });
    vi.mocked(onenotePageService.getOneNotePageContent).mockResolvedValue({
      contentText: "Here is a real summary of the week.",
    } as any);

    const result = await processAndPublishWeek(mockInput);

    expect(result.status).toBe("skipped");
    expect(onenoteTranscriptService.publishWeeklyTranscriptToOneNote).not.toHaveBeenCalled();
  });

  it("should overwrite if page exists but contains placeholder content", async () => {
    vi.mocked(onenoteTranscriptService.getWeeklyTranscriptPageState).mockResolvedValue({
      sectionId: "sec1",
      existingPage: { id: "page1" } as any,
    });
    vi.mocked(onenotePageService.getOneNotePageContent).mockResolvedValue({
      contentText: "No transcript available for this period.",
    } as any);

    const result = await processAndPublishWeek(mockInput);

    expect(result.status).toBe("created");
    expect(onenoteTranscriptService.publishWeeklyTranscriptToOneNote).toHaveBeenCalledWith(
      "token",
      "section",
      "June - Week 1",
      "<html><body></body></html>",
      "page1",
      "sec1"
    );
  });
});
