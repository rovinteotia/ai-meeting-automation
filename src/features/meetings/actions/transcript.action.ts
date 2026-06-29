"use server";

import { requireDashboardSession } from "@/features/auth/server/session";
import {
  TranscriptInputSchema,
} from "@/features/meetings/lib/transcript-insight-schema";
import type {
  MeetingTranscriptInsight,
} from "@/features/meetings/types";
import { logErrorTrace } from "@/shared/observability/error-trace";
import { processTranscriptInsight, fetchInsightById } from "@/features/meetings/server/transcript-service";

type ActionResult =
  | { success: true; insight: MeetingTranscriptInsight }
  | { success: false; error: string };

export async function generateTranscriptAction(
  joinUrl: string,
  subject: string,
  startTime: string,
  endTime: string
): Promise<ActionResult> {
  const parsed = TranscriptInputSchema.safeParse({ joinUrl, subject, startTime, endTime });
  if (!parsed.success) {
    const message = parsed.error.issues.map((issue) => issue.message).join("; ");
    return { success: false, error: `Invalid input: ${message}` };
  }

  try {
    const session = await requireDashboardSession();
    const userEmail = session.user?.email;
    
    if (!userEmail) {
      return { success: false, error: "User email is required for analysis." };
    }

    const insight = await processTranscriptInsight(
      session.accessToken,
      userEmail,
      joinUrl,
      subject,
      startTime,
      endTime
    );

    return { success: true, insight };
  } catch (error: unknown) {
    logErrorTrace("generateTranscriptAction failed", error);
    const message = error instanceof Error ? error.message : "An unexpected error occurred.";
    return { success: false, error: message };
  }
}

export async function fetchInsightByInsightIdAction(
  insightId: number
): Promise<ActionResult> {
  try {
    const session = await requireDashboardSession();
    const insight = await fetchInsightById(session.accessToken, insightId);

    if (!insight) {
      return { success: false, error: "No insight found for this meeting." };
    }

    return { success: true, insight };
  } catch (error: unknown) {
    logErrorTrace("fetchInsightByInsightIdAction failed", error);
    const message = error instanceof Error ? error.message : "An unexpected error occurred.";
    return { success: false, error: message };
  }
}
