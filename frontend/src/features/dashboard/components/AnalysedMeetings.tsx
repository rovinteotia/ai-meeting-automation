import { CheckCircle2, History, MessageSquare } from "lucide-react";
import type { AnalysedMeeting } from "@/features/dashboard/dashboard.types";
import { formatMeetingDate } from "@/features/meetings/lib/meeting-time";
import { Badge } from "@/components/ui/badge";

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
            <div
              key={meeting.id}
              className="flex min-h-40 flex-col justify-between gap-6 rounded-xl border bg-background p-5 transition-all hover:bg-accent/40 hover:shadow-md hover:-translate-y-0.5"
            >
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
                    <Badge key={i} variant="secondary" className="px-2.5 py-0.5 text-[10px] font-black uppercase tracking-tight rounded-lg bg-secondary/70">
                      {topic.length > 30 ? topic.slice(0, 30) + "..." : topic}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="flex items-end justify-end">
                <span className="text-xs font-black uppercase tracking-widest text-primary hover:text-primary/70 transition-colors cursor-pointer group">
                  View Summary <span className="group-hover:translate-x-1 transition-transform inline-block">&rarr;</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
