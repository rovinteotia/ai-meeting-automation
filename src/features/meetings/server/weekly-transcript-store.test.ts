import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  upsertWeeklyTranscriptSummary,
  getWeeklyTranscriptSummaryByKey,
} from "./weekly-transcript-store";
import { createServerSupabaseClient } from "@/lib/supabase/server";

vi.mock("@/lib/supabase/server");

describe("weekly-transcript-store", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockSupabase: any;

  beforeEach(() => {
    mockSupabase = {
      from: vi.fn().mockReturnThis(),
      upsert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      single: vi.fn(),
      maybeSingle: vi.fn(),
    };

    vi.mocked(createServerSupabaseClient).mockResolvedValue(mockSupabase);
  });

  describe("upsertWeeklyTranscriptSummary", () => {
    it("should map fields correctly to DB columns", async () => {
      const mockRecord = { id: "record-1" };
      mockSupabase.single.mockResolvedValue({ data: mockRecord, error: null });

      const input = {
        userEmail: "test@example.com",
        seriesKey: "series-1",
        sectionName: "My Section",
        monthLabel: "June",
        weekNumber: 1,
        pageTitle: "June - Week 1",
        segmentStartDate: "2026-06-01",
        segmentEndDate: "2026-06-07",
        meetingCount: 2,
        insight: {
          raw_summary: "A summary",
          action_items: [{ task: "Do this", owner: null, deadline_text: null, notes: null }],
          risk_analysis: [],
          key_decisions: [],
          follow_up_activities: [],
          speaker_key_points: [],
          raw_transcript: "",
        },
        status: "published" as const,
      };

      const result = await upsertWeeklyTranscriptSummary(input);

      expect(mockSupabase.from).toHaveBeenCalledWith("weekly_transcript_summaries");
      expect(mockSupabase.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_email: "test@example.com",
          series_key: "series-1",
          section_name: "My Section",
          summary: "A summary",
          action_items: [{ task: "Do this", owner: null, deadline_text: null, notes: null }],
          status: "published",
        }),
        { onConflict: "user_email,series_key,page_title" }
      );
      expect(result).toEqual(mockRecord);
    });
  });

  describe("getWeeklyTranscriptSummaryByKey", () => {
    it("should fetch by user, series, and page title", async () => {
      const mockRecord = { id: "record-1" };
      mockSupabase.maybeSingle.mockResolvedValue({ data: mockRecord, error: null });

      const result = await getWeeklyTranscriptSummaryByKey(
        "test@example.com",
        "series-1",
        "June - Week 1"
      );

      expect(mockSupabase.from).toHaveBeenCalledWith("weekly_transcript_summaries");
      expect(mockSupabase.eq).toHaveBeenCalledWith("user_email", "test@example.com");
      expect(mockSupabase.eq).toHaveBeenCalledWith("series_key", "series-1");
      expect(mockSupabase.eq).toHaveBeenCalledWith("page_title", "June - Week 1");
      expect(result).toEqual(mockRecord);
    });
  });
});
