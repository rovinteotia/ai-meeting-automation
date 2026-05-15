"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import {
  Button,
  Calendar,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";

interface DateFilterClientProps {
  currentFilter: string;
  currentStart?: string;
  currentEnd?: string;
}

export function DateFilterClient({
  currentFilter,
  currentStart,
  currentEnd,
}: DateFilterClientProps) {
  const router = useRouter();

  const [isCustomOpen, setIsCustomOpen] = React.useState(false);
  const [customStart, setCustomStart] = React.useState<Date | undefined>(undefined);
  const [customEnd, setCustomEnd] = React.useState<Date | undefined>(undefined);

  function buildBaseParams() {
    const params = new URLSearchParams();

    if (currentFilter) {
      params.set("filter", currentFilter);
    }

    if (currentStart) {
      params.set("start", currentStart);
    }

    if (currentEnd) {
      params.set("end", currentEnd);
    }

    return params;
  }

  const handleFilterChange = (value: string) => {
    if (value === "custom") {
      setIsCustomOpen(true);
      return;
    }

    const params = buildBaseParams();
    params.set("filter", value);
    params.delete("start");
    params.delete("end");

    router.push(`?${params.toString()}`);
  };

  const applyCustomDate = () => {
    if (!customStart || !customEnd) return;

    const params = buildBaseParams();
    params.set("filter", "custom");
    params.set("start", customStart.toISOString());

    const endOfDay = new Date(customEnd);
    endOfDay.setHours(23, 59, 59, 999);
    params.set("end", endOfDay.toISOString());

    setIsCustomOpen(false);
    router.push(`?${params.toString()}`);
  };

  return (
    <div className="flex items-center space-x-2">
      <Select value={currentFilter} onValueChange={handleFilterChange}>
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="Select timeframe" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="upcoming">Upcoming</SelectItem>
          <SelectItem value="prev_week">Previous Week</SelectItem>
          <SelectItem value="prev_month">Previous Month</SelectItem>
          <SelectItem value="prev_year">Previous Year</SelectItem>
          <SelectItem value="custom">Custom Date...</SelectItem>
        </SelectContent>
      </Select>

      <Dialog open={isCustomOpen} onOpenChange={setIsCustomOpen}>
        {/*
          max-w-2xl  — wide enough for two calendars side by side without overflow.
          w-full     — lets it shrink on small viewports before hitting the max.
        */}
        <DialogContent className="w-full max-w-2xl">
          <DialogHeader>
            <DialogTitle>Select Custom Date Range</DialogTitle>
          </DialogHeader>

          {/*
            gap-6  — reduced from gap-12 (too wide, pushed 2nd calendar off-screen).
            py-4   — reduced from py-10 (excessive vertical padding).
            items-start — align calendars to top so heights don't stretch.
          */}
          <div className="flex flex-col md:flex-row gap-6 py-4 justify-center items-start">
            <div className="flex flex-col space-y-2 flex-1">
              <span className="text-sm font-semibold px-1">Start Date</span>
              <div className="border rounded-xl p-3 bg-muted/10 shadow-sm">
                <Calendar
                  mode="single"
                  selected={customStart}
                  onSelect={setCustomStart}
                  className="rounded-md"
                />
              </div>
            </div>

            {/* Subtle vertical divider visible on md+ screens */}
            <div className="hidden md:block w-px self-stretch bg-border mx-1" />

            <div className="flex flex-col space-y-2 flex-1">
              <span className="text-sm font-semibold px-1">End Date</span>
              <div className="border rounded-xl p-3 bg-muted/10 shadow-sm">
                <Calendar
                  mode="single"
                  selected={customEnd}
                  onSelect={setCustomEnd}
                  className="rounded-md"
                  disabled={(date) =>
                    customStart ? date < customStart : false
                  }
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCustomOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={applyCustomDate}
              disabled={!customStart || !customEnd}
            >
              Apply Filter
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
