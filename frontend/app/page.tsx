import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getMeetings, GraphAuthError } from "@/services/meetings";
import { MeetingCardClient } from "@/components/features/meetings/MeetingCardClient";
import { DateFilterClient } from "@/components/features/meetings/DateFilterClient";
import { SignInButton, SignOutButton } from "@/components/auth/AuthButtons";
import type { OutlookEvent } from "@/types/meeting";

export default async function HomePage(props: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const session = await getServerSession(authOptions);

  // ── Unauthenticated View ───────────────────────────────────────────────────
  if (!session || !session.accessToken || session.error === "RefreshAccessTokenError") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-24 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">AI Meeting Automation</h1>
          <p className="text-muted-foreground">Sign in to view and analyze your meetings.</p>
        </div>
        <SignInButton />
      </main>
    );
  }

  // ── Authenticated Dashboard View ───────────────────────────────────────────
  const searchParams = await props.searchParams;
  const filter = searchParams?.filter ?? "upcoming";

  let startFilter = "";
  let endFilter = "";
  let order = "start/dateTime asc";

  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  switch (filter) {
    case "upcoming":
      startFilter = now.toISOString();
      order = "start/dateTime asc";
      break;

    case "prev_week": {
      const d = new Date(now);
      d.setDate(now.getDate() - 7);
      d.setHours(0, 0, 0, 0); 
      startFilter = d.toISOString();
      endFilter = endOfToday.toISOString();
      order = "start/dateTime desc";
      break;
    }

    case "prev_month": {
      const d = new Date(now);
      d.setMonth(now.getMonth() - 1);
      d.setHours(0, 0, 0, 0);
      startFilter = d.toISOString();
      endFilter = endOfToday.toISOString();
      order = "start/dateTime desc";
      break;
    }

    case "prev_year": {
      const d = new Date(now);
      d.setFullYear(now.getFullYear() - 1);
      d.setHours(0, 0, 0, 0);
      startFilter = d.toISOString();
      endFilter = endOfToday.toISOString();
      order = "start/dateTime desc";
      break;
    }

    case "custom": {
      const start = searchParams?.start ? new Date(searchParams.start) : null;
      const end = searchParams?.end ? new Date(searchParams.end) : null;
      if (start) start.setHours(0, 0, 0, 0);
      if (end) end.setHours(23, 59, 59, 999);
      startFilter = start?.toISOString() ?? "";
      endFilter = end?.toISOString() ?? "";
      order = "start/dateTime desc";
      break;
    }
  }

  // ── Fetch meetings ─────────────────────────────────────────────────────────
  let meetings: OutlookEvent[] = [];
  try {
    meetings = await getMeetings(session.accessToken, startFilter, endFilter, order);
  } catch (err) {
    if (err instanceof GraphAuthError) {
      // Token rejected. Show sign in prompt again.
      return (
        <main className="flex min-h-screen flex-col items-center justify-center p-24 space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-4xl font-bold tracking-tight text-red-600">Session Expired</h1>
            <p className="text-muted-foreground">Your Microsoft Graph session has expired. Please sign in again.</p>
          </div>
          <SignInButton />
        </main>
      );
    }
    throw err;
  }

  return (
    <main className="flex min-h-screen flex-col items-center p-12 space-y-8">
      <div className="w-full max-w-5xl space-y-8">
        <div className="flex justify-between items-start">
          <div className="space-y-2">
            <h1 className="text-4xl font-bold tracking-tight">Your Calendar</h1>
            <p className="text-muted-foreground">
              Welcome back, {session.user?.name}. Here are your meetings.
            </p>
          </div>

          <div className="flex flex-col items-end gap-3 mt-2">
            <SignOutButton />
            <DateFilterClient />
          </div>
        </div>

        {meetings.length === 0 ? (
          <div className="p-12 text-center bg-muted/50 rounded-xl border border-dashed text-muted-foreground">
            No meetings found for the selected timeframe.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {meetings.map((meeting) => (
              <MeetingCardClient
                key={meeting.id}
                meeting={meeting}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
