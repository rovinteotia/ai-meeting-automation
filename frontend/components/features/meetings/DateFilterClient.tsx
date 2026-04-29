"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";

export function DateFilterClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [isCustomOpen, setIsCustomOpen] = React.useState(false);
  const [customStart, setCustomStart] = React.useState<Date | undefined>(undefined);
  const [customEnd, setCustomEnd] = React.useState<Date | undefined>(undefined);

  // Read current filter from URL query params
  const currentFilter = searchParams.get("filter") || "upcoming";

  const handleFilterChange = (value: string) => {
    if (value === "custom") {
      setIsCustomOpen(true);
      return;
    }

    const params = new URLSearchParams(searchParams.toString());
    params.set("filter", value);

    // Clear custom date params when switching to a preset
    params.delete("start");
    params.delete("end");

    router.push(`?${params.toString()}`);
  };

  const applyCustomDate = () => {
    if (!customStart || !customEnd) return;

    const params = new URLSearchParams(searchParams.toString());
    params.set("filter", "custom");
    params.set("start", customStart.toISOString());

    // Include the full end day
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
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Select Custom Date Range</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col md:flex-row gap-8 py-4 justify-center">
            <div className="flex flex-col space-y-2">
              <span className="text-sm font-medium">Start Date</span>
              <div className="border rounded-md p-2">
                <Calendar
                  mode="single"
                  selected={customStart}
                  onSelect={setCustomStart}
                  className="rounded-md"
                />
              </div>
            </div>
            <div className="flex flex-col space-y-2">
              <span className="text-sm font-medium">End Date</span>
              <div className="border rounded-md p-2">
                <Calendar
                  mode="single"
                  selected={customEnd}
                  onSelect={setCustomEnd}
                  className="rounded-md"
                  disabled={(date) => (customStart ? date < customStart : false)}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCustomOpen(false)}>
              Cancel
            </Button>
            <Button onClick={applyCustomDate} disabled={!customStart || !customEnd}>
              Apply Filter
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
