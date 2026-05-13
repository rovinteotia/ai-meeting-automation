"use client";

import { useState } from "react";
import { ExternalLink, CheckCircle2 } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import type { MeetingTranscriptInsight, OutlookEvent } from "@/features/meetings/types/meeting.types";
import {
  formatMeetingDate,
  formatMeetingTime,
  getMeetingTimeState,
} from "@/features/meetings/lib/meeting-time";
import { generateTranscriptAction } from "@/features/meetings/server/transcript.action";
import { TranscriptDialog } from "@/features/meetings/components/TranscriptDialog";

interface MeetingCardClientProps {
  meeting: OutlookEvent;
}

export function MeetingCardClient({ meeting }: MeetingCardClientProps) {
  const [insight, setInsight] = useState<MeetingTranscriptInsight | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { startDate, endDate, isToday, hasStarted, isPastDay } = getMeetingTimeState(meeting);
  const joinUrl = meeting.onlineMeeting?.joinUrl;

  const fetchTranscript = async () => {
    if (insight || isLoading || !joinUrl || !hasStarted) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await generateTranscriptAction(
        joinUrl,
        meeting.subject,
        startDate.toISOString(),
        endDate.toISOString()
      );

      if (result.success) {
        setInsight(result.insight);
        return;
      }

      setError(result.error);
    } catch (error: unknown) {
      console.error("[FetchTranscript Error]", error);
      setError(error instanceof Error ? error.message : "Failed to fetch transcript");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="flex flex-col overflow-hidden border-muted bg-white text-slate-900 transition-all duration-300 hover:shadow-lg">
      <CardHeader className="border-b bg-slate-50/50 pb-4">
        <div className="flex items-start justify-between gap-4">
          <CardTitle className="line-clamp-2 text-lg font-bold leading-tight text-slate-900">
            {meeting.subject || "Untitled Meeting"}
          </CardTitle>
          <div className="flex shrink-0 gap-2">
            {meeting.isAnalyzed && (
              <Badge variant="secondary" className="bg-emerald-100 text-emerald-700 border-emerald-200 font-bold px-2 py-0.5 flex items-center gap-1 shadow-sm">
                <CheckCircle2 className="h-3 w-3" />
                Analyzed
              </Badge>
            )}
            {isToday && (
              <Badge variant="default" className="bg-blue-600 text-white shadow-sm font-bold">
                Today
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between space-y-4 bg-white pt-4">
        <div className="space-y-4">
          <div className="space-y-1">
            <div className="text-sm font-bold text-slate-800">{formatMeetingDate(startDate)}</div>
            <div className="text-base font-medium text-slate-500">
              {formatMeetingTime(startDate)} - {formatMeetingTime(endDate)}
            </div>
          </div>
        </div>

        <div className="mt-auto border-t border-dashed border-slate-100 pt-4">
          {isPastDay ? (
            <div className="flex justify-end pt-2">
              <TranscriptDialog
                subject={meeting.subject}
                isLoading={isLoading}
                error={error}
                insight={insight}
                onOpen={fetchTranscript}
              />
            </div>
          ) : isToday && !hasStarted ? (
            <div className="pt-2">
              {joinUrl ? (
                <Button
                  asChild
                  className="w-full bg-blue-600 font-bold text-white shadow-md shadow-blue-500/10 hover:bg-blue-700"
                >
                  <a href={joinUrl} target="_blank" rel="noopener noreferrer">
                    Join Meeting
                    <ExternalLink className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              ) : (
                <Button variant="outline" disabled className="w-full border-dashed">
                  No Online Link
                </Button>
              )}
            </div>
          ) : hasStarted && isToday ? (
            <div className="flex items-center justify-between pt-2">
              {joinUrl ? (
                <a
                  href={joinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-semibold text-blue-600 transition-colors hover:text-blue-700 hover:underline"
                >
                  Join Meeting
                </a>
              ) : (
                <span />
              )}

              <TranscriptDialog
                subject={meeting.subject}
                isLoading={isLoading}
                error={error}
                insight={insight}
                onOpen={fetchTranscript}
              />
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

