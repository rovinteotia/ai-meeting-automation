import { MeetingCardClient } from "@/features/meetings/components/MeetingCardClient";
import type { OutlookEvent } from "@/features/meetings/types/meeting.types";

interface MeetingListProps {
  meetings: OutlookEvent[];
}

export function MeetingList({ meetings }: MeetingListProps) {
  if (meetings.length === 0) {
    return (
      <div className="p-12 text-center bg-muted/50 rounded-xl border border-dashed text-muted-foreground">
        No meetings found for the selected timeframe.
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {meetings.map((meeting) => (
        <MeetingCardClient
          key={meeting.id}
          meeting={meeting}
        />
      ))}
    </div>
  );
}

