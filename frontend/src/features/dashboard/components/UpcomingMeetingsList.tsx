import { format, parseISO } from "date-fns";
import { Calendar } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { OutlookEvent } from "@/features/meetings/meeting.types";

interface UpcomingMeetingsListProps {
  meetings: OutlookEvent[];
}

export function UpcomingMeetingsList({ meetings }: UpcomingMeetingsListProps) {
  return (
    <Card className="col-span-1">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle>Upcoming Meetings</CardTitle>
            <CardDescription>Your schedule for the next 7 days</CardDescription>
          </div>
          <Calendar className="h-4 w-4 text-muted-foreground" />
        </div>
      </CardHeader>
      <CardContent>
        {meetings.length === 0 ? (
          <div className="text-center text-sm text-muted-foreground py-8">
            No upcoming meetings scheduled.
          </div>
        ) : (
          <div className="space-y-4">
            {meetings.map((meeting) => (
              <div
                key={meeting.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border p-4 transition-colors hover:bg-muted/50"
              >
                <div className="space-y-1">
                  <p className="text-sm font-medium leading-none">{meeting.subject || "No Subject"}</p>
                  <p className="text-sm text-muted-foreground">
                    {format(parseISO(meeting.start.dateTime), "PPp")} -{" "}
                    {format(parseISO(meeting.end.dateTime), "p")}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
