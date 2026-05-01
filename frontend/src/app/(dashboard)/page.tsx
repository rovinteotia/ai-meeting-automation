import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getMeetings, GraphAuthError } from "@/services/meetings";
import { SignInButton, SignOutButton } from "@/components/auth/AuthButtons";
import { DateFilterClient } from "@/components/features/meetings/DateFilterClient";
import { MeetingList } from "./_components/MeetingList";
import type { OutlookEvent } from "@/types/meeting";
import type { Metadata } from "next";
import { getFilterParams } from "@/lib/date-filters";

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
  const { startFilter, endFilter, order, description } = getFilterParams(filter, params);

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
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">Your Meetings</h1>
            <div className="space-y-1">
              <p className="text-muted-foreground">
                Hello, {(session.user?.name ?? "User").split(" ")[0]}. You have{" "}
                <span className="font-semibold text-foreground">{meetings.length}</span> meetings in this view.
              </p>
              <p className="text-sm font-medium text-purple-600 dark:text-purple-400">
                {description}
              </p>
            </div>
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
