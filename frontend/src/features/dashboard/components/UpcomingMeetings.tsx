import { Calendar, Clock, Users } from "lucide-react";
import type { UpcomingMeeting } from "@/features/dashboard/types/dashboard.types";
import {
  formatMeetingDate,
  formatMeetingTime as formatCalendarMeetingTime,
  parseGraphDateTime,
} from "@/features/meetings/lib/meeting-time";
import { cn } from "@/shared/utils/cn";

interface UpcomingMeetingsProps {
  meetings: UpcomingMeeting[];
}

function formatDashboardMeetingTime(meeting: UpcomingMeeting): string {
  const start = parseGraphDateTime(meeting.startDateTime, meeting.startTimeZone);
  const end = parseGraphDateTime(meeting.endDateTime, meeting.endTimeZone);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return "Time unavailable";
  }

  return `${formatMeetingDate(start)} | ${formatCalendarMeetingTime(start)} - ${formatCalendarMeetingTime(end)}`;
}

/** Returns true if the meeting's start falls on today's local calendar date. */
function isTodayMeeting(meeting: UpcomingMeeting): boolean {
  const start = parseGraphDateTime(meeting.startDateTime, meeting.startTimeZone);
  if (Number.isNaN(start.getTime())) return false;

  const now = new Date();
  return (
    start.getFullYear() === now.getFullYear() &&
    start.getMonth() === now.getMonth() &&
    start.getDate() === now.getDate()
  );
}

export function UpcomingMeetings({ meetings }: UpcomingMeetingsProps) {
  return (
    <div className="rounded-2xl border bg-card/40 p-6 shadow-sm">
      {/* Section header */}
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Upcoming Meetings</h2>
          <p className="text-sm font-medium text-muted-foreground">Scheduled for the next 7 days</p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground shadow-sm">
          <Calendar className="h-6 w-6" />
        </div>
      </div>

      {/* Content */}
      {meetings.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center gap-4 text-center text-muted-foreground rounded-2xl border border-dashed bg-muted/20">
          <Calendar className="h-10 w-10 opacity-20" />
          <p className="max-w-xs text-sm font-semibold">No meetings in the next 7 days. Your calendar is clear.</p>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(20rem,1fr))] gap-4">
          {meetings.slice(0, 5).map((meeting) => {
            const isToday = isTodayMeeting(meeting);

            return (
              <div
                key={meeting.id}
                className="flex min-h-40 flex-col justify-between gap-6 rounded-xl border bg-background p-5 transition-all hover:bg-accent/40 hover:shadow-md hover:-translate-y-0.5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <p className="line-clamp-2 min-w-0 text-base font-bold leading-tight text-foreground">
                      {meeting.subject}
                    </p>
                    <span
                      className={cn(
                        "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full shadow-sm",
                        meeting.teamsJoinUrl ? "bg-success" : "bg-info"
                      )}
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-start gap-2.5 text-xs font-semibold text-muted-foreground">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-primary/60 mt-0.5" />
                      <span>{formatDashboardMeetingTime(meeting)}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-xs font-semibold text-muted-foreground">
                      <Users className="h-3.5 w-3.5 shrink-0 text-primary/60" />
                      <span>
                        {meeting.attendeeCount} participant{meeting.attendeeCount === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-end justify-end">
                  {isToday && meeting.teamsJoinUrl ? (
                    <a
                      href={meeting.teamsJoinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-black uppercase tracking-widest text-primary hover:text-primary/70 transition-colors flex items-center gap-1.5 group"
                    >
                      Join Teams <span className="group-hover:translate-x-1 transition-transform inline-block">&rarr;</span>
                    </a>
                  ) : !meeting.teamsJoinUrl ? (
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground/40">
                      In-Person
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

