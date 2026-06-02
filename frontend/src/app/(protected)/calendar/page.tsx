import { CalendarView } from "@/features/meetings/components/CalendarView";
import { getCalendarPageData } from "@/features/meetings/server/calendar-page";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "Calendar",
  description: "View and analyze your Microsoft Teams meeting transcripts.",
});

interface CalendarPageProps {
  searchParams: Promise<{ [key: string]: string | undefined }>;
}

export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const calendarData = await getCalendarPageData(searchParams);
  return <CalendarView {...calendarData} />;
}
