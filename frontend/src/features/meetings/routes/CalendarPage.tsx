import { DateFilterClient } from "@/features/meetings/components/DateFilterClient";
import { MeetingList } from "@/features/meetings/components/MeetingList";
import { getCalendarPageData } from "@/features/meetings/server/pages/calendar.page";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "Calendar",
  description: "View and analyze your Microsoft Teams meeting transcripts.",
});

interface CalendarPageProps {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}

export default async function CalendarPage({
  searchParams,
}: CalendarPageProps) {
  const { meetings, description, firstName, filter, start, end } =
    await getCalendarPageData(searchParams);

  return (
    <div className="space-y-8">
      <header className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">Your Meetings</h1>
          <div className="space-y-1">
            <p className="text-lg text-muted-foreground">
              Hello, {firstName}. You have{" "}
              <span className="font-semibold text-foreground">{meetings.length}</span> meetings in this view.
            </p>
            <p className="text-sm font-medium text-purple-600">{description}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <DateFilterClient currentFilter={filter} currentStart={start} currentEnd={end} />
        </div>
      </header>

      <section className="animate-in fade-in slide-in-from-bottom-4 duration-500">
        <MeetingList meetings={meetings} />
      </section>
    </div>
  );
}

