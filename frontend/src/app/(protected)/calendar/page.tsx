import { APP_CONFIG } from "@/config/constants";
import {
  redirectOnGraphAuthError,
  requireDashboardSession,
} from "@/features/auth/server/dashboard-auth";
import { DateFilterClient } from "@/features/meetings/components/DateFilterClient";
import { MeetingList } from "@/features/meetings/components/MeetingList";
import { getMeetings } from "@/features/meetings/server/meetings.service";
import type { Metadata } from "next";
import { getFilterParams } from "@/features/meetings/lib/date-filters";

export const metadata: Metadata = {
  title: `Calendar | ${APP_CONFIG.NAME}`,
  description: "View and analyze your Microsoft Teams meeting transcripts.",
};

interface PageProps {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}

export default async function CalendarPage({ searchParams }: PageProps) {
  const session = await requireDashboardSession();

  const params = await searchParams;
  const filter = params?.filter ?? "upcoming";
  const { startFilter, endFilter, order, description } = getFilterParams(filter, params);

  let meetings = [];

  try {
    meetings = await getMeetings(session.accessToken, startFilter, endFilter, order);
  } catch (error) {
    redirectOnGraphAuthError(error);
    throw error;
  }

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
