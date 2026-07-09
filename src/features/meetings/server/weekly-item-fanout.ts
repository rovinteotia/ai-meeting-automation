import "server-only";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { logErrorTrace } from "@/shared/observability/error-trace";

export type FanoutItemsInput = {
  summaryId: string;
  seriesKey: string;
  pageTitle: string;
  actionItems?: Record<string, unknown>[] | null;
  riskItems?: Record<string, unknown>[] | null;
  decisionItems?: Record<string, unknown>[] | null;
  followUpActivities?: Record<string, unknown>[] | null;
};

export async function fanoutWeeklyItems(input: FanoutItemsInput): Promise<void> {
  const supabase = await createServerSupabaseClient();
  const { summaryId, seriesKey, pageTitle } = input;

  // 1. Delete any existing rows for this weekly summary (idempotency)
  await Promise.all([
    supabase.from("weekly_action_items").delete().eq("weekly_transcript_summary_id", summaryId),
    supabase.from("weekly_key_decisions").delete().eq("weekly_transcript_summary_id", summaryId),
    supabase.from("weekly_follow_up_activities").delete().eq("weekly_transcript_summary_id", summaryId),
    supabase.from("weekly_risk_analysis").delete().eq("weekly_transcript_summary_id", summaryId),
  ]);

  // 2. Prepare insertions
  const insertions = [];

  if (input.actionItems?.length) {
    insertions.push(
      supabase.from("weekly_action_items").insert(
        input.actionItems.map((item) => ({
          ...item,
          weekly_transcript_summary_id: summaryId,
          series_key: seriesKey,
          page_title: pageTitle,
        }))
      )
    );
  }

  if (input.decisionItems?.length) {
    insertions.push(
      supabase.from("weekly_key_decisions").insert(
        input.decisionItems.map((item) => ({
          ...item,
          weekly_transcript_summary_id: summaryId,
          series_key: seriesKey,
          page_title: pageTitle,
        }))
      )
    );
  }

  if (input.followUpActivities?.length) {
    insertions.push(
      supabase.from("weekly_follow_up_activities").insert(
        input.followUpActivities.map((item) => ({
          ...item,
          weekly_transcript_summary_id: summaryId,
          series_key: seriesKey,
          page_title: pageTitle,
        }))
      )
    );
  }

  if (input.riskItems?.length) {
    insertions.push(
      supabase.from("weekly_risk_analysis").insert(
        input.riskItems.map((item) => ({
          ...item,
          weekly_transcript_summary_id: summaryId,
          series_key: seriesKey,
          page_title: pageTitle,
        }))
      )
    );
  }

  if (insertions.length > 0) {
    const results = await Promise.all(insertions);
    const error = results.find((r) => r.error)?.error;
    if (error) {
      logErrorTrace("Failed to insert weekly fanout records", error);
      throw error;
    }
  }
}
