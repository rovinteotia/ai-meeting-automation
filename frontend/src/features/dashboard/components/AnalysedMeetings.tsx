
import { History, MessageSquare } from "lucide-react";
import type { AnalysedMeeting } from "@/features/dashboard/types/dashboard.types";
import { AnalysedMeetingCard } from "@/features/dashboard/components/AnalysedMeetingCard";

interface AnalysedMeetingsProps {
  meetings: AnalysedMeeting[];
}

export function AnalysedMeetings({ meetings }: AnalysedMeetingsProps) {
  return (
    <div className="rounded-2xl border bg-card/40 p-6 shadow-sm">
      {/* Section header */}
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Analysed Meetings</h2>
          <p className="text-sm font-medium text-muted-foreground">Recently summarized transcripts</p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground shadow-sm">
          <History className="h-6 w-6" />
        </div>
      </div>

      {/* Content */}
      {meetings.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center gap-4 text-center text-muted-foreground rounded-2xl border border-dashed bg-muted/20">
          <MessageSquare className="h-10 w-10 opacity-20" />
          <p className="max-w-xs text-sm font-semibold">No meetings analysed yet. Summarize a transcript to see it here.</p>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(20rem,1fr))] gap-4">
          {meetings.map((meeting) => (
            <AnalysedMeetingCard key={meeting.id} meeting={meeting} />
          ))}
        </div>
      )}
    </div>
  );
}

