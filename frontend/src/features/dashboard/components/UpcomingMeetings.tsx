import { Calendar, Clock, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import type { UpcomingMeeting } from "@/features/dashboard/dashboard.types";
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

export function UpcomingMeetings({ meetings }: UpcomingMeetingsProps) {
  return (
    <Card className="rounded-xl">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle>Upcoming Meetings</CardTitle>
            <CardDescription>Next 7 days</CardDescription>
          </div>
          <Calendar className="h-4 w-4 text-muted-foreground" />
        </div>
      </CardHeader>
      <CardContent>
        {meetings.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center gap-3 text-center text-muted-foreground">
            <Calendar className="h-9 w-9" />
            <p className="max-w-xs text-sm">No meetings in the next 7 days. Your calendar is clear.</p>
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(18rem,1fr))] gap-3">
            {meetings.slice(0, 5).map((meeting) => (
              <div
                key={meeting.id}
                className="flex min-h-36 flex-col justify-between gap-4 rounded-md border bg-card p-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="line-clamp-2 min-w-0 text-sm font-medium leading-snug text-foreground">
                      {meeting.subject}
                    </p>
                    <span
                      className={cn(
                        "mt-1 h-2.5 w-2.5 shrink-0 rounded-full",
                        meeting.teamsJoinUrl ? "bg-success" : "bg-info"
                      )}
                    />
                  </div>
                  <div className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{formatDashboardMeetingTime(meeting)}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {meeting.attendeeCount} participant{meeting.attendeeCount === 1 ? "" : "s"}
                    </span>
                  </div>
                </div>
                <div className="flex min-h-8 items-end justify-end text-sm">
                  {meeting.teamsJoinUrl ? (
                    <a
                      href={meeting.teamsJoinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Join &rarr;
                    </a>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
