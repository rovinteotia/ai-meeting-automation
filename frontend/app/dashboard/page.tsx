import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getMeetings, getProcessedMeeting, GraphAuthError } from "@/services/meetings";
import { MeetingCardClient } from "@/components/features/meetings/MeetingCardClient";
import { DateFilterClient } from "@/components/features/meetings/DateFilterClient";
import type { OutlookEvent } from "@/types/meeting";

/** Redirect target for all authentication failures */
const SIGN_IN_URL = "/api/auth/signin?callbackUrl=/dashboard";

export default async function DashboardPage(props: {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
  const session = await getServerSession(authOptions);

  // Guard 1: No session at all
  if (!session) {
    redirect(SIGN_IN_URL);
  }

  // Guard 2: Token refresh failed (refresh token expired / revoked)
  // session.error is typed via types/next-auth.d.ts
  if (!session.accessToken || session.error === "RefreshAccessTokenError") {
    redirect(SIGN_IN_URL);
  }

  // ── Build Graph API filter from URL search params ──────────────────────────
  const searchParams = await props.searchParams;
  const filter = searchParams?.filter ?? "upcoming";

  let startFilter = "";
  let endFilter = "";
  let order = "start/dateTime asc";

  const now = new Date();

  switch (filter) {
    case "upcoming":
      startFilter = now.toISOString();
      order = "start/dateTime asc";
      break;

    case "prev_week": {
      const d = new Date();
      d.setDate(now.getDate() - 7);
      startFilter = d.toISOString();
      endFilter = now.toISOString();
      order = "start/dateTime desc";
      break;
    }

    case "prev_month": {
      const d = new Date();
      d.setMonth(now.getMonth() - 1);
      startFilter = d.toISOString();
      endFilter = now.toISOString();
      order = "start/dateTime desc";
      break;
    }

    case "prev_year": {
      const d = new Date();
      d.setFullYear(now.getFullYear() - 1);
      startFilter = d.toISOString();
      endFilter = now.toISOString();
      order = "start/dateTime desc";
      break;
    }

    case "custom":
      startFilter = searchParams?.start ?? "";
      endFilter = searchParams?.end ?? "";
      order = "start/dateTime desc";
      break;
  }

  // ── Fetch meetings — redirect on auth failure ──────────────────────────────
  let meetings: OutlookEvent[] = [];
  try {
    meetings = await getMeetings(session.accessToken, startFilter, endFilter, order);
  } catch (err) {
    // Guard 3: Graph API rejected our token — force re-authentication
    if (err instanceof GraphAuthError) {
      redirect(SIGN_IN_URL);
    }
    throw err; // Re-throw unexpected errors
  }

  // ── Render ─────────────────────────────────────────────────────────────────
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

          <div className="mt-2">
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
                localData={getProcessedMeeting(meeting.id)}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
