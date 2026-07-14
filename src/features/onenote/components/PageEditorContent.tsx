"use client";

import * as React from "react";
import { CheckCircle2, XCircle, BarChart3 } from "lucide-react";
import { Card } from "@/components/ui";
import type { OneNotePageContent } from "@/features/onenote/types";
import { TranscriptSummaryTab } from "@/features/meetings/components/TranscriptSummaryTab";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";
import type { TranscriptStatusEntry } from "@/server/models/WeeklyTranscriptSummary";

interface PageEditorContentProps {
  pageId: string;
  pageTitle: string;
  pageContent: OneNotePageContent | null;
  pageError: string | null;
}

function TranscriptCoverageBar({ breakdown }: { breakdown: TranscriptStatusEntry[] }) {
  if (!breakdown || breakdown.length === 0) return null;

  const withTranscript = breakdown.filter((e) => e.status === "found" || e.status === "cached");
  const withoutTranscript = breakdown.filter((e) => e.status === "no_transcript");
  const noJoinUrl = breakdown.filter((e) => e.status === "no_join_url");

  return (
    <div className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
        <BarChart3 className="h-3.5 w-3.5" />
        Transcript Coverage
      </div>
      <div className="space-y-2">
        {withTranscript.map((e, index) => (
          <div key={`${e.subject}-${index}`} className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            <span className="text-slate-700">{e.subject}</span>
            {e.status === "cached" && (
              <span className="ml-auto rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700">cached</span>
            )}
          </div>
        ))}
        {withoutTranscript.map((e, index) => (
          <div key={`${e.subject}-${index}`} className="flex items-center gap-2 text-sm">
            <XCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span className="text-slate-500">{e.subject}</span>
            <span className="ml-auto rounded-full bg-rose-50 px-2 py-0.5 text-xs text-rose-600">
              {e.reason ?? "no transcript"}
            </span>
          </div>
        ))}
        {noJoinUrl.map((e, index) => (
          <div key={`${e.subject}-${index}`} className="flex items-center gap-2 text-sm">
            <XCircle className="h-4 w-4 shrink-0 text-slate-300" />
            <span className="text-slate-400 line-through">{e.subject}</span>
            <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">non-Teams</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PageEditorContent({
  pageContent,
  pageError,
}: PageEditorContentProps) {
  if (pageError) {
    return (
      <Card className="border border-destructive/20 bg-destructive/10 p-5 text-sm text-destructive shadow-none">
        {pageError}
      </Card>
    );
  }

  if (!pageContent?.dbRecord) {
    return (
      <p className="text-sm leading-7 text-muted-foreground">
        No content available. Run a sync to generate summaries.
      </p>
    );
  }

  const { dbRecord } = pageContent;

  if (dbRecord.status === "placeholder") {
    return (
      <p className="text-sm leading-7 text-muted-foreground">
        No transcript available for this period. Enable meeting recording and transcription in Microsoft Teams to generate AI summaries.
      </p>
    );
  }

  const insight = {
    action_items: dbRecord.action_items,
    risk_analysis: dbRecord.risk_items,
    key_decisions: dbRecord.decision_items,
    follow_up_activities: dbRecord.follow_up_activities,
    speaker_key_points: [],
    raw_summary: dbRecord.summary,
    raw_transcript: "",
  } as unknown as MeetingTranscriptInsight;

  return (
    <div className="space-y-2 pb-8">
      <TranscriptSummaryTab insight={insight} rawSummary={(dbRecord.summary as string) ?? ""} />
    </div>
  );
}
