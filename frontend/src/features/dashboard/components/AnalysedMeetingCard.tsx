"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import type { AnalysedMeeting } from "@/features/dashboard/types/dashboard.types";
import { formatMeetingDate } from "@/features/meetings/lib/meeting-time";
import { fetchInsightByInsightIdAction } from "@/features/meetings/server/transcript.action";
import { TranscriptDialog } from "@/features/meetings/components/TranscriptDialog";
import type { MeetingTranscriptInsight } from "@/features/meetings/types/meeting.types";

interface AnalysedMeetingCardProps {
  meeting: AnalysedMeeting;
}

const VIEW_SUMMARY_TRIGGER = (
  <span className="group cursor-pointer text-xs font-black uppercase tracking-widest text-primary transition-colors hover:text-primary/70">
    View Summary{" "}
    <span className="inline-block transition-transform group-hover:translate-x-1">&rarr;</span>
  </span>
);

export function AnalysedMeetingCard({ meeting }: AnalysedMeetingCardProps) {
  const [insight, setInsight] = useState<MeetingTranscriptInsight | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpen = async () => {
    if (insight || isLoading) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await fetchInsightByInsightIdAction(Number(meeting.id));
      if (result.success) {
        setInsight(result.insight);
      } else {
        setError(result.error);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load summary.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-40 flex-col justify-between gap-6 rounded-xl border bg-background p-5 transition-all hover:-translate-y-0.5 hover:bg-accent/40 hover:shadow-md">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <p className="line-clamp-2 min-w-0 text-base font-bold leading-tight text-foreground">
            {meeting.subject}
          </p>
          <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-success drop-shadow-sm" />
        </div>
        <div className="text-xs font-semibold text-muted-foreground">
          Meeting on {formatMeetingDate(new Date(meeting.meetingStartTime))}
        </div>
      </div>

      <div className="flex items-end justify-end">
        <TranscriptDialog
          subject={meeting.subject}
          isLoading={isLoading}
          error={error}
          insight={insight}
          onOpen={handleOpen}
          trigger={VIEW_SUMMARY_TRIGGER}
          defaultTab="summary"
        />
      </div>
    </div>
  );
}

