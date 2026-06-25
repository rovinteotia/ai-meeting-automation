"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  DialogTrigger,
} from "@/components/ui";
import { EmptyText } from "./TranscriptDialogHelpers";
import { parseRawTranscriptEntries } from "@/features/meetings/lib/raw-transcript";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";
import { TranscriptSummaryTab } from "./TranscriptSummaryTab";

interface TranscriptDialogProps {
  subject: string;
  isLoading: boolean;
  error: string | null;
  insight: MeetingTranscriptInsight | null;
  onOpen: () => void;
  trigger?: React.ReactNode;
  defaultTab?: "raw" | "summary";
}

export function TranscriptDialog({
  subject,
  isLoading,
  error,
  insight,
  onOpen,
  trigger,
  defaultTab = "raw",
}: TranscriptDialogProps) {
  const rawSummary = formatSummaryText(insight?.raw_summary ?? "");
  const rawTranscriptEntries = parseRawTranscriptEntries(insight?.raw_transcript ?? "");

  return (
    <Dialog onOpenChange={(open) => open && onOpen()}>
      <DialogTrigger asChild>
        {trigger || (
          <Button
            variant="outline"
            size="sm"
            className="font-semibold border-slate-200 hover:bg-slate-50"
          >
            Show transcript
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col bg-white">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-slate-900">{subject}</DialogTitle>
          <DialogDescription className="text-slate-500">
            Structured meeting insights extracted from the transcript
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 flex-1 overflow-y-auto pr-2">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
              <p className="text-sm font-medium text-slate-600">Analyzing transcript with AI...</p>
            </div>
          ) : error ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-12 text-center text-slate-500">
              <p className="font-medium">Meeting has been cancelled or Transcript feature is not enabled</p>
            </div>
          ) : insight ? (
            <Tabs defaultValue={defaultTab} className="space-y-5">
              <TabsList>
                <TabsTrigger value="raw">Raw Transcript</TabsTrigger>
                <TabsTrigger value="summary">Summarized Transcript</TabsTrigger>
              </TabsList>

              <TabsContent value="raw">
                {rawTranscriptEntries.length > 0 ? (
                  <ul className="space-y-3">
                    {rawTranscriptEntries.map((entry, index) => (
                      <li
                        key={`${entry.speaker}-${index}`}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                      >
                        <p className="text-sm leading-7 text-slate-700">
                          <span className="font-semibold text-slate-900">{entry.speaker}</span>
                          {" - "}
                          {entry.text}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyText text="No raw transcript available." />
                )}
              </TabsContent>

              <TabsContent value="summary">
                <TranscriptSummaryTab insight={insight} rawSummary={rawSummary} />
              </TabsContent>
            </Tabs>
          ) : (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-12 text-center text-slate-400">
              <p className="font-medium">No processed transcript data available for this meeting.</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function formatSummaryText(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const candidate =
        typeof parsed.raw_summary === "string"
          ? parsed.raw_summary
          : typeof parsed.summary === "string"
            ? parsed.summary
            : typeof parsed.overview === "string"
              ? parsed.overview
              : "";
      return candidate.trim();
    } catch {
      return "";
    }
  }

  return trimmed;
}
