"use client";

import { forwardRef, useState } from "react";
import { AlertCircle, CheckCircle2, ExternalLink, Loader2 } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import type { MeetingTranscriptInsight, OutlookEvent } from "@/features/meetings/types";
import {
  formatMeetingDate,
  formatMeetingTime,
  getMeetingTimeState,
} from "@/features/meetings/lib/meeting-time";
import { generateTranscriptAction } from "@/features/meetings/actions/transcript.action";
import { TranscriptDialog } from "./TranscriptDialog";

interface MeetingCardClientProps {
  meeting: OutlookEvent;
}

export function MeetingCardClient({ meeting }: MeetingCardClientProps) {
  const [insight, setInsight] = useState<MeetingTranscriptInsight | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState(meeting.analysisStatus);
  const [error, setError] = useState<string | null>(meeting.analysisError ?? null);

  const { startDate, endDate, isToday, hasStarted, isPastDay } = getMeetingTimeState(meeting);
  const joinUrl = meeting.onlineMeeting?.joinUrl;

  const fetchTranscript = async () => {
    if (insight || isLoading || !hasStarted) {
      return;
    }

    if (!joinUrl) {
      setError("This meeting does not have a Teams join link.");
      setAnalysisStatus("failed");
      return;
    }

    setIsLoading(true);
    setError(null);
    setAnalysisStatus("processing");

    try {
      const result = await generateTranscriptAction(
        joinUrl,
        meeting.subject,
        startDate.toISOString(),
        endDate.toISOString()
      );

      if (result.success) {
        setInsight(result.insight);
        setAnalysisStatus("completed");
        return;
      }

      setError(result.error);
      setAnalysisStatus("failed");
    } catch (error: unknown) {
      console.error("[FetchTranscript Error]", error);
      setError(error instanceof Error ? error.message : "Failed to fetch transcript");
      setAnalysisStatus("failed");
    } finally {
      setIsLoading(false);
    }
  };

  const isCompleted = analysisStatus === "completed" || Boolean(meeting.isAnalyzed);
  const triggerLabel = insight || isCompleted ? "View insights" : error ? "Retry analysis" : "Analyze";

  return (
    <Card className="flex flex-col overflow-hidden border-muted bg-white text-slate-900 transition-all duration-300 hover:shadow-lg">
      <CardHeader className="border-b bg-slate-50/50 pb-4">
        <div className="flex items-start justify-between gap-4">
          <CardTitle className="line-clamp-2 text-lg font-bold leading-tight text-slate-900">
            {meeting.subject || "Untitled Meeting"}
          </CardTitle>
          <div className="flex shrink-0 gap-2">
            {isCompleted && (
              <Badge variant="secondary" className="bg-emerald-100 text-emerald-700 border-emerald-200 font-bold px-2 py-0.5 flex items-center gap-1 shadow-sm">
                <CheckCircle2 className="h-3 w-3" />
                Analyzed
              </Badge>
            )}
            {analysisStatus === "processing" && (
              <Badge variant="secondary" className="border-blue-200 bg-blue-50 px-2 py-0.5 font-bold text-blue-700 shadow-sm">
                <Loader2 className="h-3 w-3 animate-spin" />
                Processing
              </Badge>
            )}
            {analysisStatus === "failed" && (
              <Badge variant="secondary" className="border-red-200 bg-red-50 px-2 py-0.5 font-bold text-red-700 shadow-sm">
                <AlertCircle className="h-3 w-3" />
                Failed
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
                trigger={<AnalysisButton label={triggerLabel} />}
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
                trigger={<AnalysisButton label={triggerLabel} />}
              />
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

const AnalysisButton = forwardRef<
  HTMLButtonElement,
  React.ComponentProps<typeof Button> & { label: string }
>(function AnalysisButton({ label, ...props }, ref) {
  return (
    <Button
      ref={ref}
      variant="outline"
      size="sm"
      className="border-slate-200 font-semibold hover:bg-slate-50"
      {...props}
    >
      {label}
    </Button>
  );
});

