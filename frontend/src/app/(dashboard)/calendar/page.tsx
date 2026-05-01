import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getMeetings } from "@/services/meetings";
import { DateFilterClient } from "@/components/features/meetings/DateFilterClient";
import { MeetingList } from "@/components/features/meetings/MeetingList";
import type { Metadata } from "next";
import { getFilterParams } from "@/lib/date-filters";

export const metadata: Metadata = {
  title: "Calendar | AI Meeting Automation",
  description: "View and analyze your Microsoft Teams meeting transcripts.",
};

interface PageProps {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}

export default async function CalendarPage({ searchParams }: PageProps) {
  const session = await getServerSession(authOptions);
  const params = await searchParams;

  if (!session?.accessToken) return null;

  const filter = params?.filter ?? "upcoming";
  const { startFilter, endFilter, order, description } = getFilterParams(filter, params);

  const meetings = await getMeetings(session.accessToken, startFilter, endFilter, order);

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">Your Meetings</h1>
          <div className="space-y-1">
            <p className="text-muted-foreground text-lg">
              Hello, {(session.user?.name ?? "User").split(" ")[0]}. You have{" "}
              <span className="font-semibold text-foreground">{meetings.length}</span> meetings in this view.
            </p>
            <p className="text-sm font-medium text-purple-600">
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <DateFilterClient />
        </div>
      </header>

      <section className="animate-in fade-in slide-in-from-bottom-4 duration-500">
        <MeetingList meetings={meetings} />
      </section>
    </div>
  );
}
