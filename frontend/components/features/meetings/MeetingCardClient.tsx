"use client";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { OutlookEvent } from "@/types/meeting";

interface MeetingCardClientProps {
  meeting: OutlookEvent;
}

export function MeetingCardClient({ meeting }: MeetingCardClientProps) {
  const [summary, setSummary] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getCorrectDate = (dateStr: string, timeZone: string) => {
    if (timeZone === "UTC" && !dateStr.endsWith("Z")) {
      return new Date(dateStr + "Z");
    }
    return new Date(dateStr);
  };

  const startDate = getCorrectDate(meeting.start.dateTime, meeting.start.timeZone);
  const endDate = getCorrectDate(meeting.end.dateTime, meeting.end.timeZone);
  const isToday = startDate.toDateString() === new Date().toDateString();
  const hasStarted = new Date() > startDate;

  const fetchTranscript = async () => {
    // Only fetch if we don't have a summary, it's an online meeting, and it has started
    if (summary || isLoading || !meeting.onlineMeeting?.joinUrl || !hasStarted) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/meetings/transcript", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          joinUrl: meeting.onlineMeeting.joinUrl,
          subject: meeting.subject,
          startTime: startDate.toISOString(),
          endTime: endDate.toISOString(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch transcript");
      }

      setSummary(data.summary);
    } catch (err: unknown) {
      console.error("[FetchTranscript Error]", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to fetch transcript";
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="flex flex-col hover:shadow-lg transition-all duration-300 border-muted bg-card text-card-foreground">
      <CardHeader className="pb-4 border-b bg-muted/20">
        <div className="flex justify-between items-start gap-4">
          <CardTitle className="text-lg font-semibold leading-tight line-clamp-2">
            {meeting.subject || "Untitled Meeting"}
          </CardTitle>
          {isToday && (
            <Badge variant="default" className="bg-green-600 text-white shrink-0">
              Today
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4 flex-1 flex flex-col justify-between">
        <div className="space-y-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-foreground">
              {startDate.toLocaleDateString("en-IN", {
                weekday: "long",
                month: "short",
                day: "numeric",
                year: "numeric",
                timeZone: "Asia/Kolkata",
              })}
            </div>
            <div className="text-base font-medium text-muted-foreground">
              {startDate.toLocaleTimeString("en-IN", { 
                hour: "2-digit", 
                minute: "2-digit",
                timeZone: "Asia/Kolkata",
              })} -{" "}
              {endDate.toLocaleTimeString("en-IN", { 
                hour: "2-digit", 
                minute: "2-digit",
                timeZone: "Asia/Kolkata",
              })}
            </div>
          </div>
        </div>

        <div className="pt-4 mt-auto flex items-center justify-between border-t border-muted border-dashed">
          {meeting.onlineMeeting?.joinUrl && (
            <a
              href={meeting.onlineMeeting.joinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-blue-600 hover:underline font-medium dark:text-blue-400"
            >
              Join Meeting
            </a>
          )}

          <Dialog onOpenChange={(open) => open && fetchTranscript()}>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="ml-auto"
                disabled={!meeting.onlineMeeting?.joinUrl || !hasStarted}
              >
                {!meeting.onlineMeeting?.joinUrl 
                  ? "No Online Link" 
                  : !hasStarted 
                    ? "Not started" 
                    : "Show transcript"}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
              <DialogHeader>
                <DialogTitle>{meeting.subject}</DialogTitle>
                <DialogDescription>AI-Generated Meeting Summary & Transcript Analysis</DialogDescription>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto mt-4 pr-2">
                {isLoading ? (
                  <div className="flex flex-col items-center justify-center py-12 space-y-4">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                    <p className="text-sm text-muted-foreground animate-pulse">
                      Analyzing transcript with Cerebras AI...
                    </p>
                  </div>
                ) : error ? (
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600">
                    <p className="font-semibold mb-1">Could not process transcript</p>
                    <p>{error}</p>
                    <p className="mt-4 text-xs text-red-500 italic">
                      Note: Transcripts are only available for meetings that were recorded and transcribed in Microsoft Teams.
                    </p>
                  </div>
                ) : summary ? (
                  <div className="prose prose-sm max-w-none dark:prose-invert">
                    <div className="p-6 bg-slate-50 dark:bg-slate-900 rounded-xl border shadow-sm whitespace-pre-wrap leading-relaxed">
                      {summary}
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center bg-muted/30 rounded-xl border border-dashed text-muted-foreground">
                    <p>No processed transcript data available for this meeting.</p>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardContent>
    </Card>
  );
}

