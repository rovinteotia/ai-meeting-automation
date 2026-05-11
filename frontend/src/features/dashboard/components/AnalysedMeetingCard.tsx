"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AnalysedMeeting } from "@/features/dashboard/dashboard.types";
import { formatMeetingDate } from "@/features/meetings/lib/meeting-time";
import { fetchInsightByInsightIdAction } from "@/features/meetings/server/transcript.action";
import { TranscriptDialog } from "@/features/meetings/components/TranscriptDialog";
import type { MeetingTranscriptInsight } from "@/features/meetings/meeting.types";

interface AnalysedMeetingCardProps {
  meeting: AnalysedMeeting;
}

/** Reusable trigger element — static, no component state dependency. */
const VIEW_SUMMARY_TRIGGER = (
  <span className="text-xs font-black uppercase tracking-widest text-primary hover:text-primary/70 transition-colors cursor-pointer group">
    View Summary{" "}
    <span className="group-hover:translate-x-1 transition-transform inline-block">&rarr;</span>
  </span>
);

export function AnalysedMeetingCard({ meeting }: AnalysedMeetingCardProps) {
  const [insight, setInsight] = useState<MeetingTranscriptInsight | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpen = async () => {
    // Don't re-fetch if insight is already loaded.
    if (insight || isLoading) return;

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
    <div className="flex min-h-40 flex-col justify-between gap-6 rounded-xl border bg-background p-5 transition-all hover:bg-accent/40 hover:shadow-md hover:-translate-y-0.5">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <p className="line-clamp-2 min-w-0 text-base font-bold leading-tight text-foreground">
            {meeting.subject}
          </p>
          <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-success drop-shadow-sm" />
        </div>
        <div className="text-xs font-semibold text-muted-foreground">
          Analysed on {formatMeetingDate(new Date(meeting.analyzedAt))}
        </div>
        <div className="flex flex-wrap gap-2">
          {meeting.keyTopics.map((topic, i) => (
            <Badge
              key={i}
              variant="secondary"
              className="px-2.5 py-0.5 text-[10px] font-black uppercase tracking-tight rounded-lg bg-secondary/70"
            >
              {topic.length > 30 ? topic.slice(0, 30) + "..." : topic}
            </Badge>
          ))}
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
