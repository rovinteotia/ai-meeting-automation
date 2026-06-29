"use client";

import * as React from "react";
import type { OutlookEvent } from "@/features/meetings/types";
import { MeetingSearchBar } from "./MeetingSearchBar";
import { MeetingCardClient } from "./MeetingCardClient";

interface MeetingListWithSearchProps {
  meetings: OutlookEvent[];
}

function filterMeetings(meetings: OutlookEvent[], query: string): OutlookEvent[] {
  const q = query.trim().toLowerCase();
  if (!q) return meetings;

  return meetings.filter((m) =>
    (m.subject ?? "Untitled Meeting").toLowerCase().includes(q)
  );
}

export function MeetingListWithSearch({ meetings }: MeetingListWithSearchProps) {
  const [searchQuery, setSearchQuery] = React.useState("");

  const filtered = filterMeetings(meetings, searchQuery);
  const isSearching = searchQuery.trim().length > 0;

  return (
    <div className="space-y-5">
      {/* Search bar — always visible */}
      <div className="flex justify-start">
        <MeetingSearchBar
          value={searchQuery}
          onChange={setSearchQuery}
          resultCount={filtered.length}
          totalCount={meetings.length}
        />
      </div>

      {/* Results grid */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center bg-muted/50 rounded-xl border border-dashed text-muted-foreground">
          {isSearching
            ? `No meetings found matching "${searchQuery}".`
            : "No meetings found for the selected timeframe."}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((meeting) => (
            <MeetingCardClient key={meeting.id} meeting={meeting} />
          ))}
        </div>
      )}
    </div>
  );
}
