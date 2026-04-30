import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getMeetings, GraphAuthError } from "@/services/meetings";
import { SignInButton, SignOutButton } from "@/components/auth/AuthButtons";
import { DateFilterClient } from "@/components/features/meetings/DateFilterClient";
import { MeetingList } from "./_components/MeetingList";
import type { OutlookEvent } from "@/types/meeting";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard | AI Meeting Automation",
  description: "View and analyze your Microsoft Teams meeting transcripts.",
};

interface PageProps {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}

export default async function DashboardPage({ searchParams }: PageProps) {
  const session = await getServerSession(authOptions);
  const params = await searchParams;

  // ── Unauthenticated View ───────────────────────────────────────────────────
  if (!session || !session.accessToken || session.error === "RefreshAccessTokenError") {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-24 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">AI Meeting Automation</h1>
          <p className="text-muted-foreground">Sign in with your Microsoft account to get started.</p>
        </div>
        <SignInButton />
      </main>
    );
  }

  // ── Dashboard Logic ────────────────────────────────────────────────────────
  const filter = params?.filter ?? "upcoming";
  const { startFilter, endFilter, order } = getFilterParams(filter, params);

  let meetings: OutlookEvent[] = [];
  try {
    meetings = await getMeetings(session.accessToken, startFilter, endFilter, order);
  } catch (err) {
    if (err instanceof GraphAuthError) {
      return (
        <main className="flex min-h-screen flex-col items-center justify-center p-24 space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-4xl font-bold tracking-tight text-destructive">Session Expired</h1>
            <p className="text-muted-foreground">Please sign in again to restore your connection.</p>
          </div>
          <SignInButton />
        </main>
      );
    }
    throw err;
  }

  return (
    <main className="flex min-h-screen flex-col items-center p-8 md:p-12 space-y-8 bg-background">
      <div className="w-full max-w-[1400px] space-y-8">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-tight">Your Meetings</h1>
            <p className="text-muted-foreground">
              Hello, {(session.user?.name ?? "User").split(" ")[0]}. You have {meetings.length} meetings in this view.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <DateFilterClient />
            <div className="h-8 w-px bg-border hidden md:block" />
            <SignOutButton />
          </div>
        </header>

        <section className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <MeetingList meetings={meetings} />
        </section>
      </div>
    </main>
  );
}

// ── Helper: Date Filtering ───────────────────────────────────────────────────
function getFilterParams(filter: string, params: Record<string, string | undefined>) {
  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  let startFilter = "";
  let endFilter = "";
  let order = "start/dateTime asc";

  switch (filter) {
    case "upcoming":
      startFilter = now.toISOString();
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

    case "custom": {
      const start = params?.start ? new Date(params.start) : null;
      const end = params?.end ? new Date(params.end) : null;
      if (start) start.setHours(0, 0, 0, 0);
      if (end) end.setHours(23, 59, 59, 999);
      startFilter = start?.toISOString() ?? "";
      endFilter = end?.toISOString() ?? "";
      order = "start/dateTime desc";
      break;
    }
  }

  return { startFilter, endFilter, order };
}
