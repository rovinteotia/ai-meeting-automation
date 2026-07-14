import "server-only";

import connectToDatabase from "@/lib/mongodb/mongoose";
import WeeklyTranscriptSummaryModel from "@/server/models/WeeklyTranscriptSummary";
import type { WeeklyTranscriptSummaryRecord } from "./weekly-transcript-store";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapToRecord(doc: any): WeeklyTranscriptSummaryRecord {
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
    processing_attempts: doc.processing_attempts ?? 0,
  };
}

export async function getWeeklyTranscriptSummaries(
  userEmail: string,
  seriesKey: string
): Promise<WeeklyTranscriptSummaryRecord[]> {
  await connectToDatabase();

  try {
    const data = await WeeklyTranscriptSummaryModel.find({
      user_email: userEmail,
      series_key: seriesKey,
      status: "published",
    })
      .sort({ segment_start_date: -1 })
      .lean();

    return data.map(mapToRecord);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to fetch weekly transcript summaries: ${msg}`);
  }
}

export async function getWeeklyTranscriptSummaryByKey(
  userEmail: string,
  seriesKey: string,
  pageTitle: string
): Promise<WeeklyTranscriptSummaryRecord | null> {
  await connectToDatabase();

  try {
    const data = await WeeklyTranscriptSummaryModel.findOne({
      user_email: userEmail,
      series_key: seriesKey,
      page_title: pageTitle,
    }).lean();

    return data ? mapToRecord(data) : null;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to fetch weekly transcript summary by key: ${msg}`);
  }
}

export async function getWeeklyTranscriptSummariesByKeys(
  userEmail: string,
  keys: Array<{ seriesKey: string; pageTitle: string }>
): Promise<WeeklyTranscriptSummaryRecord[]> {
  await connectToDatabase();
  if (keys.length === 0) return [];

  const seriesKeys = Array.from(new Set(keys.map(k => k.seriesKey)));
  const pageTitles = Array.from(new Set(keys.map(k => k.pageTitle)));

  try {
    const data = await WeeklyTranscriptSummaryModel.find({
      user_email: userEmail,
      series_key: { $in: seriesKeys },
      page_title: { $in: pageTitles },
    }).lean();

    const records = data.map(mapToRecord);
    const keySet = new Set(keys.map(k => `${k.seriesKey}:${k.pageTitle}`));
    return records.filter(r => keySet.has(`${r.series_key}:${r.page_title}`));
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to fetch bulk weekly transcript summaries: ${msg}`);
  }
}

export async function getWeeklyTranscriptSummaryById(
  id: string
): Promise<WeeklyTranscriptSummaryRecord | null> {
  await connectToDatabase();

  try {
    const data = await WeeklyTranscriptSummaryModel.findById(id).lean();
    return data ? mapToRecord(data) : null;
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to fetch weekly transcript summary by id: ${msg}`);
  }
}

export async function listDistinctSeries(
  userEmail: string
): Promise<Array<{ series_key: string; section_name: string }>> {
  await connectToDatabase();

  try {
    const data = await WeeklyTranscriptSummaryModel.find({ 
      user_email: userEmail,
      status: "published",
    })
      .select("series_key section_name created_at")
      .sort({ created_at: -1 })
      .lean();

    const seen = new Set<string>();
    const result: Array<{ series_key: string; section_name: string }> = [];

    for (const row of data) {
      if (!seen.has(row.series_key)) {
        seen.add(row.series_key);
        result.push({ series_key: row.series_key, section_name: row.section_name });
      }
    }

    return result.sort((a, b) => a.section_name.localeCompare(b.section_name));
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to fetch distinct series: ${msg}`);
  }
}
