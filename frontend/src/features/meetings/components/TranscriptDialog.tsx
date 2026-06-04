"use client";

import React from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Loader2,
  UserRound,
  AlignLeft,
  Lightbulb,
  ListTodo,
  Scale,
  ShieldAlert,
  ArrowRightCircle,
} from "lucide-react";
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
import { parseRawTranscriptEntries } from "@/features/meetings/lib/raw-transcript";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";

interface TranscriptDialogProps {
  subject: string;
  isLoading: boolean;
  error: string | null;
  insight: MeetingTranscriptInsight | null;
  onOpen: () => void;
  trigger?: React.ReactNode;
  /** Which tab to open by default. Defaults to "raw". */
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
  const speakerKeyPoints = insight?.speaker_key_points ?? [];
  const actionItems = insight?.action_items ?? [];
  const keyDecisions = insight?.key_decisions ?? [];
  const riskAnalysis = insight?.risk_analysis ?? [];
  const followUpActivities = insight?.follow_up_activities ?? [];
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
                <div className="space-y-6">
                  <InsightSection title="Summary" icon={AlignLeft}>
                    {rawSummary ? (
                      <p className="text-sm leading-7 text-slate-700">{rawSummary}</p>
                    ) : (
                      <EmptyText text="No summary available." />
                    )}
                  </InsightSection>

                  <InsightSection title="Key Points" icon={Lightbulb}>
                    {speakerKeyPoints.length > 0 ? (
                      <ul className="space-y-3">
                        {speakerKeyPoints.map((item, index) => (
                          <li
                            key={`${item.speaker}-${index}`}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                          >
                            <div className="font-medium text-slate-900">{item.speaker}</div>
                            <p className="mt-2 text-sm leading-6 text-slate-700">{item.point}</p>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyText text="No key points identified." />
                    )}
                  </InsightSection>

                  <InsightSection title="Decision Items" icon={Scale}>
                    {keyDecisions.length > 0 ? (
                      <ul className="space-y-3">
                        {keyDecisions.map((item, index) => (
                          <li
                            key={`${item.decision}-${index}`}
                            className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
                          >
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <span className="text-sm leading-6 text-slate-700">{item.decision}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyText text="None identified." />
                    )}
                  </InsightSection>

                  <InsightSection title="Action Items" icon={ListTodo}>
                    {actionItems.length > 0 ? (
                      <ul className="space-y-3">
                        {actionItems.map((item, index) => (
                          <li
                            key={`${item.task}-${index}`}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                          >
                            <div className="font-medium text-slate-900">{item.task}</div>
                            <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">
                              <MetaPill
                                icon={<UserRound className="h-3.5 w-3.5" />}
                                label={item.owner ? `Owner: ${item.owner}` : "Owner: Unassigned"}
                              />
                              <MetaPill
                                icon={<CalendarClock className="h-3.5 w-3.5" />}
                                label={
                                  item.deadline_text
                                    ? `Deadline: ${item.deadline_text}`
                                    : item.deadline_iso
                                      ? `Deadline: ${item.deadline_iso}`
                                      : "Deadline: Not specified"
                                }
                              />
                            </div>
                            {item.notes ? (
                              <p className="mt-3 text-sm leading-6 text-slate-600">{item.notes}</p>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyText text="No action items identified." />
                    )}
                  </InsightSection>

                  <InsightSection title="Risk Items" icon={ShieldAlert}>
                    {riskAnalysis.length > 0 ? (
                      <ul className="space-y-3">
                        {riskAnalysis.map((item, index) => (
                          <li
                            key={`${item.risk}-${index}`}
                            className="rounded-xl border border-amber-200 bg-amber-50/70 p-4"
                          >
                            <div className="flex items-start gap-3">
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                              <div className="min-w-0 space-y-2">
                                <div className="font-medium text-slate-900">{item.risk}</div>
                                <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                                  <MetaPill icon={null} label={`Severity: ${item.severity}`} />
                                  <MetaPill
                                    icon={<UserRound className="h-3.5 w-3.5" />}
                                    label={item.owner ? `Owner: ${item.owner}` : "Owner: Unassigned"}
                                  />
                                </div>
                                <p className="text-sm leading-6 text-slate-700">
                                  Mitigation: {item.mitigation}
                                </p>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyText text="No risk items identified." />
                    )}
                  </InsightSection>

                  <InsightSection title="Follow-Up Activities" icon={ArrowRightCircle}>
                    {followUpActivities.length > 0 ? (
                      <ul className="space-y-3">
                        {followUpActivities.map((item, index) => (
                          <li
                            key={`${item.activity}-${index}`}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                          >
                            <div className="font-medium text-slate-900">{item.activity}</div>
                            <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">
                              <MetaPill
                                icon={<UserRound className="h-3.5 w-3.5" />}
                                label={item.owner ? `Owner: ${item.owner}` : "Owner: Unassigned"}
                              />
                              <MetaPill
                                icon={<CalendarClock className="h-3.5 w-3.5" />}
                                label={
                                  item.deadline_text
                                    ? `Timeline: ${item.deadline_text}`
                                    : item.deadline_iso
                                      ? `Timeline: ${item.deadline_iso}`
                                      : "Timeline: Not specified"
                                }
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyText text="No follow-up activities identified." />
                    )}
                  </InsightSection>
                </div>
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

function InsightSection({
  title,
  icon: Icon = ClipboardList,
  children,
}: {
  title: string;
  icon?: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <h3 className="flex items-center gap-2.5 border-b border-slate-100 pb-2 text-lg font-bold tracking-tight text-slate-900">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50/80 text-blue-600 ring-1 ring-blue-100/50">
          <Icon className="h-4 w-4" />
        </div>
        {title}
      </h3>
      {children}
    </section>
  );
}

function MetaPill({
  icon,
  label,
}: {
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1">
      {icon}
      {label}
    </span>
  );
}

function EmptyText({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
      {text}
    </p>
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
