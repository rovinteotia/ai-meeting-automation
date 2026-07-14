import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  upsertWeeklyTranscriptSummary,
  getWeeklyTranscriptSummaryByKey,
  type UpsertWeeklyTranscriptInput,
} from "./weekly-transcript-store";

// Mock Mongoose model and connectToDatabase
vi.mock("@/lib/mongodb/mongoose", () => ({ default: vi.fn().mockResolvedValue(undefined) }));

const mockRecord = {
  _id: { toString: () => "record-1" },
  id: "record-1",
  user_email: "test@example.com",
  series_key: "series-1",
  section_name: "My Section",
  month_label: "June",
  week_number: 1,
  page_title: "June - Week 1",
  segment_start_date: "2026-06-01",
  segment_end_date: "2026-06-07",
  meeting_count: 2,
  meetings_analyzed: 2,
  meetings_with_transcript: 1,
  meetings_without_transcript: 1,
  transcript_status_breakdown: [],
  summary: "A summary",
  action_items: [],
  risk_items: [],
  decision_items: [],
  follow_up_activities: [],
  status: "published",
  created_at: new Date("2026-06-10T00:00:00Z"),
  updated_at: new Date("2026-06-10T00:00:00Z"),
};

vi.mock("@/server/models/WeeklyTranscriptSummary", () => ({
  default: {
    findOneAndUpdate: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(mockRecord) }),
    findOne: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(mockRecord) }),
  },
}));

const baseInput: UpsertWeeklyTranscriptInput = {
  userEmail: "test@example.com",
  seriesKey: "series-1",
  sectionName: "My Section",
  monthLabel: "June",
  weekNumber: 1,
  pageTitle: "June - Week 1",
  segmentStartDate: "2026-06-01",
  segmentEndDate: "2026-06-07",
  meetingCount: 2,
  meetingsAnalyzed: 2,
  meetingsWithTranscript: 1,
  meetingsWithoutTranscript: 1,
  transcriptStatusBreakdown: [],
  insight: {
    raw_summary: "A summary",
    action_items: [],
    risk_analysis: [],
    key_decisions: [],
    follow_up_activities: [],
    speaker_key_points: [],
    raw_transcript: "",
  },
  status: "published",
};

describe("weekly-transcript-store (MongoDB)", () => {
  describe("upsertWeeklyTranscriptSummary", () => {
    it("should return a mapped record with id", async () => {
      const result = await upsertWeeklyTranscriptSummary(baseInput);
      expect(result.id).toBe("record-1");
      expect(result.user_email).toBe("test@example.com");
      expect(result.meetings_analyzed).toBe(2);
    });
  });

  describe("getWeeklyTranscriptSummaryByKey", () => {
    it("should fetch and map by user, series, and page title", async () => {
      const result = await getWeeklyTranscriptSummaryByKey(
        "test@example.com",
        "series-1",
        "June - Week 1"
      );
      expect(result?.id).toBe("record-1");
      expect(result?.page_title).toBe("June - Week 1");
    });
  });
});
