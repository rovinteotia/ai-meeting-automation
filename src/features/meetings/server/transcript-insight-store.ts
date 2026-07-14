import "server-only";

import connectToDatabase from "@/lib/mongodb/mongoose";
import MeetingTranscriptInsightModel from "@/server/models/MeetingTranscriptInsight";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  type TranscriptInsightRecord,
  type TranscriptInsightRow,
  mapRowToRecord,
} from "./transcript-insight-mappers";
import { getISTDate } from "@/lib/timezone";

export type { TranscriptInsightRecord } from "./transcript-insight-mappers";

export type TranscriptInsightStatusInput = {
  userEmail: string;
  joinUrl: string;
  subject: string;
  startTime: string;
  endTime: string;
  modelName?: string | null;
  promptVersion?: number | null;
};

export async function getStoredTranscriptInsight(
  userEmail: string,
  joinUrl: string,
  startTime: string,
  endTime: string,
  summaryVersion: number
): Promise<TranscriptInsightRecord | null> {
  await connectToDatabase();
  try {
    const doc = await MeetingTranscriptInsightModel.findOne({
      user_email: userEmail,
      join_url: joinUrl,
      start_time: new Date(startTime),
      end_time: new Date(endTime),
    }).lean();

    if (!doc) return null;

    if (doc.summary_version !== summaryVersion) return null;

    return mapRowToRecord(doc as unknown as TranscriptInsightRow);
  } catch (error) {
    logErrorTrace("Failed to load transcript insight", error);
    return null;
  }
}

export async function getRecentTranscriptInsights(
  userEmail: string,
  sinceDate: Date
): Promise<TranscriptInsightRecord[]> {
  await connectToDatabase();
  try {
    const docs = await MeetingTranscriptInsightModel.find({
      user_email: userEmail,
      start_time: { $gte: sinceDate },
    })
      .sort({ start_time: -1 })
      .lean();

    return docs.map(doc => mapRowToRecord(doc as unknown as TranscriptInsightRow));
  } catch (error) {
    logErrorTrace("Failed to load recent transcript insights", error);
    return [];
  }
}

export async function storeTranscriptInsight(
  userEmail: string,
  input: TranscriptInsightRecord,
  summaryVersion: number,
  metadata?: { modelName?: string | null; promptVersion?: number | null }
): Promise<void> {
  await connectToDatabase();
  try {
    const filter = {
      user_email: userEmail,
      join_url: input.joinUrl,
      start_time: new Date(input.startTime),
      end_time: new Date(input.endTime),
    };

    const update = {
      user_email: userEmail,
      meeting_id: input.meetingId,
      transcript_id: input.transcriptId,
      join_url: input.joinUrl,
      subject: input.subject,
      start_time: new Date(input.startTime),
      end_time: new Date(input.endTime),
      transcript_created_at: input.transcriptCreatedAt ? new Date(input.transcriptCreatedAt) : null,
      raw_summary: input.raw_summary,
      summary_version: summaryVersion,
      analysis_status: "completed",
      analysis_error: null,
      model_name: metadata?.modelName ?? null,
      prompt_version: metadata?.promptVersion ?? summaryVersion,
      processed_at: getISTDate(),
      meeting_speaker_key_points: input.speaker_key_points ?? [],
      meeting_action_items: input.action_items ?? [],
      meeting_key_decisions: input.key_decisions ?? [],
      meeting_follow_up_activities: input.follow_up_activities ?? [],
      meeting_risk_analysis: input.risk_analysis ?? [],
    };

    await MeetingTranscriptInsightModel.findOneAndUpdate(
      filter,
      { $set: update },
      { upsert: true, returnDocument: 'after' }
    );
  } catch (error) {
    logErrorTrace("Failed to store transcript insight", error);
    throw error;
  }
}

export async function markTranscriptInsightProcessing(input: TranscriptInsightStatusInput): Promise<void> {
  await connectToDatabase();
  try {
    const filter = {
      user_email: input.userEmail,
      join_url: input.joinUrl,
      start_time: new Date(input.startTime),
      end_time: new Date(input.endTime),
    };

    const update = {
      user_email: input.userEmail,
      join_url: input.joinUrl,
      subject: input.subject,
      start_time: new Date(input.startTime),
      end_time: new Date(input.endTime),
      analysis_status: "processing",
      analysis_error: null,
      model_name: input.modelName ?? null,
      prompt_version: input.promptVersion ?? null,
      processing_started_at: getISTDate(),
    };

    await MeetingTranscriptInsightModel.findOneAndUpdate(
      filter,
      { $set: update },
      { upsert: true }
    );
  } catch (error) {
    logErrorTrace("Failed to mark transcript insight as processing", error);
  }
}

export async function markTranscriptInsightFailed(input: TranscriptInsightStatusInput & { error: string }): Promise<void> {
  await connectToDatabase();
  try {
    const filter = {
      user_email: input.userEmail,
      join_url: input.joinUrl,
      start_time: new Date(input.startTime),
      end_time: new Date(input.endTime),
    };

    const update = {
      user_email: input.userEmail,
      join_url: input.joinUrl,
      subject: input.subject,
      start_time: new Date(input.startTime),
      end_time: new Date(input.endTime),
      analysis_status: "failed",
      analysis_error: input.error,
      model_name: input.modelName ?? null,
      prompt_version: input.promptVersion ?? null,
      processed_at: getISTDate(),
    };

    await MeetingTranscriptInsightModel.findOneAndUpdate(
      filter,
      { $set: update },
      { upsert: true }
    );
  } catch (error) {
    logErrorTrace("Failed to mark transcript insight as failed", error);
  }
}
