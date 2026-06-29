import { DateFilterClient } from "./DateFilterClient";
import { MeetingListWithSearch } from "./MeetingListWithSearch";
import type { getCalendarPageData } from "@/features/meetings/server/calendar-page";

type CalendarViewProps = Awaited<ReturnType<typeof getCalendarPageData>>;

export function CalendarView({
  meetings,
  description,
  firstName,
  filter,
  start,
  end,
}: CalendarViewProps) {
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
        <MeetingListWithSearch meetings={meetings} />
      </section>
    </div>
  );
}
