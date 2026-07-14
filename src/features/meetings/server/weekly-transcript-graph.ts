import "server-only";

import { API } from "@/shared/config/constants";
import { logErrorTrace } from "@/shared/observability/error-trace";
import {
  assertGraphAuth,
  fetchGraphTranscriptWithRetry,
  GraphApiError,
  throwGraphApiFailure,
} from "@/server/clients/graph-client";
import { logWeeklySyncEvent } from "@/features/meetings/server/weekly-sync-log";

type RawLogInput = {
  message: string;
  metadata: Record<string, unknown>;
};

export async function getTranscriptGraphJson<T>(
  accessToken: string,
  url: string,
  context: string,
  action: string,
  rawLog: RawLogInput,
  allow403?: boolean,
  signal?: AbortSignal
): Promise<T> {
  try {
    const res = await fetchGraphTranscriptWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      cache: "no-store",
      signal,
    });

    await assertGraphAuth(res);

    if (!res.ok) {
      if (allow403 && res.status === 403) {
        throw new GraphApiError(403, "Access denied to resource");
      }
      await throwGraphApiFailure(context, res, action);
    }

    const data = (await res.json()) as T;
    logWeeklySyncEvent(rawLog.message, {
      ...rawLog.metadata,
      url,
      response: data,
    });
    return data;
  } catch (error: unknown) {
    if (allow403 && error instanceof GraphApiError && error.status === 403) {
      throw error;
    }
    logErrorTrace("Weekly transcript Graph JSON request failed", error, { context });
    throw error;
  }
}

export async function getTranscriptVtt(
  accessToken: string,
  meetingId: string,
  transcriptId: string,
  joinUrl: string,
  signal?: AbortSignal
): Promise<string> {
  const url =
    `${API.GRAPH_BASE_URL}/me/onlineMeetings/${meetingId}` +
    `/transcripts/${transcriptId}/content?$format=text/vtt`;

  try {
    const res = await fetchGraphTranscriptWithRetry(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal,
    });

    await assertGraphAuth(res);
    if (!res.ok) {
      await throwGraphApiFailure(
        "downloading weekly transcript content; required scope OnlineMeetings.Read",
        res,
        "download transcript content"
      );
    }

    const rawVtt = await res.text();
    logWeeklySyncEvent("Weekly transcript content raw API response", {
      meetingId,
      transcriptId,
      joinUrl,
      url,
      rawBodyLength: rawVtt.length,
      rawBodyPreview: rawVtt.slice(0, 500),
    });
    return rawVtt;
  } catch (error: unknown) {
    logErrorTrace("Weekly transcript Graph content request failed", error, {
      meetingId,
      transcriptId,
    });
    throw error;
  }
}
