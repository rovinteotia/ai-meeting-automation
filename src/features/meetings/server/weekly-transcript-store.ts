import "server-only";

import connectToDatabase from "@/lib/mongodb/mongoose";
import WeeklyTranscriptSummaryModel from "@/server/models/WeeklyTranscriptSummary";
import type { TranscriptStatusEntry } from "@/server/models/WeeklyTranscriptSummary";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";

export type { TranscriptStatusEntry };

export type WeeklyTranscriptSummaryRecord = {
  id: string;
  user_email: string;
  series_key: string;
  section_name: string;
  month_label: string;
  week_number: number;
  page_title: string;
  segment_start_date: string;
  segment_end_date: string;
  summary: string | null;
  action_items: Record<string, unknown>[] | null;
  risk_items: Record<string, unknown>[] | null;
  decision_items: Record<string, unknown>[] | null;
  follow_up_activities: Record<string, unknown>[] | null;
  meeting_count: number;
  meetings_analyzed: number;
  meetings_with_transcript: number;
  meetings_without_transcript: number;
  transcript_status_breakdown: TranscriptStatusEntry[];
  status: "published" | "placeholder" | "no_transcripts";
  processing_attempts: number;
  created_at: string;
  updated_at: string;
};

export type UpsertWeeklyTranscriptInput = {
  userEmail: string;
  seriesKey: string;
  sectionName: string;
  monthLabel: string;
  weekNumber: number;
  pageTitle: string;
  segmentStartDate: string;
  segmentEndDate: string;
  meetingCount: number;
  meetingsAnalyzed: number;
  meetingsWithTranscript: number;
  meetingsWithoutTranscript: number;
  transcriptStatusBreakdown: TranscriptStatusEntry[];
  insight: MeetingTranscriptInsight | null;
  status: "published" | "placeholder" | "no_transcripts";
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapToRecord(doc: any): WeeklyTranscriptSummaryRecord {
  return {
    ...doc,
    id: doc._id.toString(),
    created_at: doc.created_at ? new Date(doc.created_at).toISOString() : "",
    updated_at: doc.updated_at ? new Date(doc.updated_at).toISOString() : "",
    summary: doc.summary ?? null,
    action_items: doc.action_items ?? null,
    risk_items: doc.risk_items ?? null,
    decision_items: doc.decision_items ?? null,
    follow_up_activities: doc.follow_up_activities ?? null,
    meetings_analyzed: doc.meetings_analyzed ?? 0,
    meetings_with_transcript: doc.meetings_with_transcript ?? 0,
    meetings_without_transcript: doc.meetings_without_transcript ?? 0,
    transcript_status_breakdown: doc.transcript_status_breakdown ?? [],
  };
}

export async function upsertWeeklyTranscriptSummary(
  input: UpsertWeeklyTranscriptInput
): Promise<WeeklyTranscriptSummaryRecord> {
  await connectToDatabase();

  const data = {
    user_email: input.userEmail,
    series_key: input.seriesKey,
    section_name: input.sectionName,
    month_label: input.monthLabel,
    week_number: input.weekNumber,
    page_title: input.pageTitle,
    segment_start_date: input.segmentStartDate,
    segment_end_date: input.segmentEndDate,
    meeting_count: input.meetingCount,
    meetings_analyzed: input.meetingsAnalyzed,
    meetings_with_transcript: input.meetingsWithTranscript,
    meetings_without_transcript: input.meetingsWithoutTranscript,
    transcript_status_breakdown: input.transcriptStatusBreakdown,
    summary: input.insight?.raw_summary ?? null,
    action_items: input.insight?.action_items ?? null,
    risk_items: input.insight?.risk_analysis ?? null,
    decision_items: input.insight?.key_decisions ?? null,
    follow_up_activities: input.insight?.follow_up_activities ?? null,
    status: input.status,
  };

  try {
    const record = await WeeklyTranscriptSummaryModel.findOneAndUpdate(
      {
        user_email: input.userEmail,
        series_key: input.seriesKey,
        page_title: input.pageTitle,
      },
      {
        $set: data,
        $inc: { processing_attempts: 1 }
      },
      { returnDocument: 'after', upsert: true }
    ).lean();

    return mapToRecord(record);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to upsert weekly transcript summary: ${msg}`);
  }
}

/**
 * Resets all weekly transcript summaries that are stuck in "no_transcripts" or
 * "placeholder" status for a given user. Called before a manual "Sync All" to
 * ensure no record is permanently blocked by the circuit breaker.
 */
export async function resetStuckWeeklySummaries(userEmail: string): Promise<number> {
  await connectToDatabase();
  try {
    const result = await WeeklyTranscriptSummaryModel.updateMany(
      {
        user_email: userEmail,
        $or: [
          { status: { $in: ["no_transcripts", "placeholder"] } },
          // "published" but with no actual analyzed meetings = stale cache hit
          { status: "published", meetings_analyzed: 0 },
        ],
      },
      {
        $set: { processing_attempts: 0 },
      }
    );
    return result.modifiedCount ?? 0;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to reset stuck weekly summaries: ${msg}`);
  }
}

export {
  getWeeklyTranscriptSummaries,
  getWeeklyTranscriptSummaryByKey,
  getWeeklyTranscriptSummaryById,
  getWeeklyTranscriptSummariesByKeys,
  listDistinctSeries,
} from "./weekly-transcript-query";

export async function deleteWeeklyTranscriptSummariesBySeries(
  userEmail: string,
  seriesKey: string
): Promise<number> {
  await connectToDatabase();
  try {
    const result = await WeeklyTranscriptSummaryModel.deleteMany({
      user_email: userEmail,
      series_key: seriesKey,
    });
    return result.deletedCount ?? 0;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to delete distinct series: ${msg}`);
  }
}

export async function deleteWeeklyTranscriptSummaryById(
  userEmail: string,
  id: string
): Promise<void> {
  await connectToDatabase();
  try {
    await WeeklyTranscriptSummaryModel.deleteOne({ user_email: userEmail, _id: id });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to delete summary by id: ${msg}`);
  }
}
