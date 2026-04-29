import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// Define the TypeScript shape of a Graph API Event
type OutlookEvent = {
  id: string;
  subject: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  isOnlineMeeting: boolean;
  onlineMeetingProvider?: string;
  onlineMeeting?: { joinUrl: string };
};

async function getUpcomingMeetings(accessToken: string): Promise<OutlookEvent[]> {
  // Grab the next 10 upcoming events, selecting only the fields we need to save bandwidth
  const res = await fetch(
    "https://graph.microsoft.com/v1.0/me/events?$select=subject,start,end,isOnlineMeeting,onlineMeetingProvider,onlineMeeting&$orderby=start/dateTime&$filter=start/dateTime ge '2024-01-01T00:00:00Z'&$top=10",
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      // Best practice: cache the calendar for 60 seconds to avoid hitting API limits
      next: { revalidate: 60 }, 
    }
  );

  if (!res.ok) {
    console.error("Graph API Error:", await res.text());
    return [];
  }

  const data = await res.json();
  return data.value;
}

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session || !session.accessToken) {
    redirect("/");
  }

  // Fetch directly on the server
  const meetings = await getUpcomingMeetings(session.accessToken as string);

  return (
    <main className="flex min-h-screen flex-col items-center p-12 space-y-8">
      <div className="w-full max-w-5xl space-y-8">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">Your Calendar</h1>
          <p className="text-muted-foreground">
            Welcome back, {session.user?.name}. Here are your upcoming Outlook meetings.
          </p>
        </div>

        {meetings.length === 0 ? (
          <div className="p-12 text-center bg-muted/50 rounded-xl border border-dashed text-muted-foreground">
            No upcoming meetings found on your calendar.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {meetings.map((meeting) => {
              const startDate = new Date(meeting.start.dateTime);
              const endDate = new Date(meeting.end.dateTime);
              
              const isToday = startDate.toDateString() === new Date().toDateString();
              
              return (
                <Card key={meeting.id} className="hover:shadow-lg transition-all duration-300 border-muted">
                  <CardHeader className="pb-4 border-b bg-muted/20">
                    <div className="flex justify-between items-start gap-4">
                      <CardTitle className="text-lg font-semibold leading-tight">{meeting.subject || "Untitled Meeting"}</CardTitle>
                      {isToday && <Badge variant="default" className="bg-green-600 text-white shrink-0">Today</Badge>}
                    </div>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <div className="space-y-1">
                      <div className="text-sm font-medium text-foreground">
                        {startDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    
                    <div className="pt-2">
                      {meeting.isOnlineMeeting ? (
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="bg-blue-100 text-blue-800 hover:bg-blue-200 dark:bg-blue-900/30 dark:text-blue-300">
                            {meeting.onlineMeetingProvider === "teamsForBusiness" ? "Microsoft Teams" : meeting.onlineMeetingProvider || "Online Meeting"}
                          </Badge>
                          {meeting.onlineMeeting?.joinUrl && (
                            <a 
                              href={meeting.onlineMeeting.joinUrl} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-xs text-blue-600 hover:underline dark:text-blue-400"
                            >
                              Join Now
                            </a>
                          )}
                        </div>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">In-Person</Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </main>
  );
}
