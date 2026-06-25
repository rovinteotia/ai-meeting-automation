"use client";

import React from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  UserRound,
  AlignLeft,
  Lightbulb,
  ListTodo,
  Scale,
  ShieldAlert,
  ArrowRightCircle,
} from "lucide-react";
import { InsightSection, MetaPill, EmptyText } from "./TranscriptDialogHelpers";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";

interface TranscriptSummaryTabProps {
  insight: MeetingTranscriptInsight;
  rawSummary: string;
}

export function TranscriptSummaryTab({ insight, rawSummary }: TranscriptSummaryTabProps) {
  const speakerKeyPoints = insight.speaker_key_points ?? [];
  const actionItems = insight.action_items ?? [];
  const keyDecisions = insight.key_decisions ?? [];
  const riskAnalysis = insight.risk_analysis ?? [];
  const followUpActivities = insight.follow_up_activities ?? [];

  return (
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
  );
}
