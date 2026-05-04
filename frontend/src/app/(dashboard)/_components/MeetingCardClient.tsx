"use client";

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { ExternalLink } from "lucide-react";
import type { OutlookEvent } from "@/types/meeting";
import { generateTranscriptAction } from "@/app/(dashboard)/_actions/transcript";
import { TranscriptDialog } from "./TranscriptDialog";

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
  
  const now = new Date();
  const isToday = startDate.toDateString() === now.toDateString();
  const hasStarted = now > startDate;
  
  // A "past day" is a meeting whose date is strictly before today
  const isPastDay = new Date(startDate.toDateString()) < new Date(now.toDateString());
  
  const joinUrl = meeting.onlineMeeting?.joinUrl;

  const fetchTranscript = async () => {
    if (summary || isLoading || !joinUrl || !hasStarted) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await generateTranscriptAction(
        joinUrl,
        meeting.subject,
        startDate.toISOString(),
        endDate.toISOString()
      );

      // generateTranscriptAction returns a typed union — no throws needed
      if (result.success) {
        setSummary(result.summary);
      } else {
        setError(result.error);
      }
    } catch (err: unknown) {
      // Catches unexpected network-level failures only
      console.error("[FetchTranscript Error]", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to fetch transcript";
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="flex flex-col hover:shadow-lg transition-all duration-300 border-muted bg-white text-slate-900 overflow-hidden">
      <CardHeader className="pb-4 border-b bg-slate-50/50">
        <div className="flex justify-between items-start gap-4">
          <CardTitle className="text-lg font-bold leading-tight line-clamp-2 text-slate-900">
            {meeting.subject || "Untitled Meeting"}
          </CardTitle>
          {isToday && (
            <Badge variant="default" className="bg-green-600 text-white shrink-0 shadow-sm">
              Today
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4 flex-1 flex flex-col justify-between bg-white">
        <div className="space-y-4">
          <div className="space-y-1">
            <div className="text-sm font-bold text-slate-800">
              {startDate.toLocaleDateString("en-IN", {
                weekday: "long",
                month: "short",
                day: "numeric",
                year: "numeric",
                timeZone: "Asia/Kolkata",
              })}
            </div>
            <div className="text-base font-medium text-slate-500">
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

        <div className="pt-4 mt-auto border-t border-slate-100 border-dashed">
          {isPastDay ? (
            // 1. Past Days View: ONLY "Show transcript" button
            <div className="flex justify-end pt-2">
              <TranscriptDialog
                subject={meeting.subject}
                isLoading={isLoading}
                error={error}
                summary={summary}
                onOpen={fetchTranscript}
              />
            </div>
          ) : !hasStarted ? (
            // 2. Upcoming Meeting View (Today or Future): ONLY "Join Meeting" button
            <div className="pt-2">
              {joinUrl ? (
                <Button
                  asChild
                  className="w-full font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/10"
                >
                  <a href={joinUrl} target="_blank" rel="noopener noreferrer">
                    Join Meeting
                    <ExternalLink className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              ) : (
                <Button variant="outline" disabled className="w-full border-dashed">
                  No Online Link
                </Button>
              )}
            </div>
          ) : (
            // 3. Ongoing Today View: Show both Join link and Transcript button
            <div className="flex items-center justify-between pt-2">
              {joinUrl && (
                <a
                  href={joinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-blue-600 hover:text-blue-700 hover:underline font-semibold transition-colors"
                >
                  Join Meeting
                </a>
              )}

              <TranscriptDialog
                subject={meeting.subject}
                isLoading={isLoading}
                error={error}
                summary={summary}
                onOpen={fetchTranscript}
              />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
