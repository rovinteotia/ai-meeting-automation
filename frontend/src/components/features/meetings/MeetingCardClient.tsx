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
import { Loader2, ExternalLink } from "lucide-react";
import type { OutlookEvent } from "@/types/meeting";
import { generateTranscriptAction } from "@/actions/meetings";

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

      setSummary(result.summary);
    } catch (err: unknown) {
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

        <div className="pt-4 mt-auto flex flex-col gap-3 border-t border-slate-100 border-dashed">
          {!hasStarted ? (
            // Upcoming Meeting View: Only Join Meeting Button
            joinUrl ? (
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
            )
          ) : (
            // Ongoing or Past Meeting View: Show Transcript Button and Join Link
            <div className="flex items-center justify-between">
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

              <Dialog onOpenChange={(open) => open && fetchTranscript()}>
                <DialogTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="ml-auto font-semibold border-slate-200 hover:bg-slate-50"
                  >
                    Show transcript
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col bg-white">
                  <DialogHeader>
                    <DialogTitle className="text-2xl font-bold text-slate-900">{meeting.subject}</DialogTitle>
                    <DialogDescription className="text-slate-500">AI-Generated Meeting Summary & Transcript Analysis</DialogDescription>
                  </DialogHeader>

                  <div className="flex-1 overflow-y-auto mt-4 pr-2">
                    {isLoading ? (
                      <div className="flex flex-col items-center justify-center py-12 space-y-4">
                        <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
                        <p className="text-sm text-slate-600 font-medium">
                          Analyzing transcript with AI...
                        </p>
                      </div>
                    ) : error ? (
                      <div className="p-6 bg-red-50 border border-red-100 rounded-xl text-sm text-red-700">
                        <p className="font-bold mb-1">Could not process transcript</p>
                        <p>{error}</p>
                        <p className="mt-4 text-xs text-red-500 italic">
                          Note: Transcripts are only available for meetings that were recorded and transcribed in Microsoft Teams.
                        </p>
                      </div>
                    ) : summary ? (
                      <div className="prose prose-slate max-w-none">
                        <div className="p-8 bg-slate-50 rounded-2xl border border-slate-100 shadow-sm whitespace-pre-wrap leading-relaxed text-slate-800 font-medium">
                          {summary}
                        </div>
                      </div>
                    ) : (
                      <div className="p-12 text-center bg-slate-50/50 rounded-2xl border-2 border-dashed border-slate-200 text-slate-400">
                        <p className="font-medium">No processed transcript data available for this meeting.</p>
                      </div>
                    )}
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
