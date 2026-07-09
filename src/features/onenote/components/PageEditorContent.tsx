"use client";

import * as React from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { Button, Card } from "@/components/ui";
import { updateOneNotePageContentAction } from "@/features/onenote/actions/onenote.action";
import type { OneNotePageContent } from "@/features/onenote/types";
import { TranscriptSummaryTab } from "@/features/meetings/components/TranscriptSummaryTab";
import type { MeetingTranscriptInsight } from "@/features/meetings/types";

interface PageEditorContentProps {
  pageId: string;
  pageTitle: string;
  pageContent: OneNotePageContent | null;
  pageError: string | null;
  onPageUpdated?: (pageId: string, updates: Partial<OneNotePageContent>) => void;
}

export function PageEditorContent({
  pageId,
  pageTitle,
  pageContent,
  pageError,
  onPageUpdated,
}: PageEditorContentProps) {
  const router = useRouter();
  const [isEditing, setIsEditing] = React.useState(false);
  const [draftContent, setDraftContent] = React.useState(pageContent?.contentText ?? "");
  const [isSaving, startSaving] = React.useTransition();

  const handleSave = () => {
    if (isSaving || draftContent === (pageContent?.contentText ?? "")) {
      setIsEditing(false);
      return;
    }

    startSaving(async () => {
      const result = await updateOneNotePageContentAction({ pageId, content: draftContent });
      if (!result.success) {
        toast.error(result.error ?? "Failed to update page content.");
        return;
      }
      onPageUpdated?.(pageId, { lastModifiedDateTime: new Date().toISOString(), contentText: draftContent });
      setIsEditing(false);
      toast.success("Page content updated.");
      router.refresh();
    });
  };

  if (pageError) {
    return (
      <Card className="border border-destructive/20 bg-destructive/10 p-5 text-sm text-destructive shadow-none">
        {pageError}
      </Card>
    );
  }

  if (pageContent?.dbRecord) {
    const { dbRecord } = pageContent;
    const insight = {
      action_items: dbRecord.action_items,
      risk_analysis: dbRecord.risk_items,
      key_decisions: dbRecord.decision_items,
      follow_up_activities: dbRecord.follow_up_activities,
      speaker_key_points: [], // Not currently stored at the weekly level
      raw_summary: dbRecord.summary,
      raw_transcript: "",
    } as unknown as MeetingTranscriptInsight;

    return (
      <div className="space-y-4 pb-8">
        <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Structured Weekly Summary
        </div>
        {dbRecord.status === "placeholder" ? (
          <p className="text-sm leading-7 text-muted-foreground">
            No transcript available for this period. Enable meeting recording and transcription in Microsoft Teams to generate AI summaries.
          </p>
        ) : (
          <TranscriptSummaryTab insight={insight} rawSummary={(dbRecord.summary as string) ?? ""} />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
          Page content
        </div>
        {isEditing ? (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => { setDraftContent(pageContent?.contentText ?? ""); setIsEditing(false); }}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={handleSave} disabled={isSaving}>
              {isSaving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        ) : (
          <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => setIsEditing(true)}>
            <Pencil className="h-4 w-4" />
            Edit content
          </Button>
        )}
      </div>

      {isEditing ? (
        <div className="space-y-3">
          <textarea
            value={draftContent}
            onChange={(e) => setDraftContent(e.target.value)}
            className="min-h-[240px] w-full resize-y rounded-2xl border border-border bg-background px-4 py-3 text-sm leading-7 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            placeholder={`Start writing in ${pageTitle}...`}
            disabled={isSaving}
          />
          <p className="text-xs text-muted-foreground">
            Line breaks are preserved. Rich OneNote formatting is simplified to plain text here for reliable inline editing.
          </p>
        </div>
      ) : pageContent?.contentText ? (
        <div className="whitespace-pre-wrap wrap-break-word text-sm leading-7 text-foreground/90">
          {pageContent.contentText}
        </div>
      ) : (
        <p className="text-sm leading-7 text-muted-foreground">
          No readable content was found for {pageTitle}. The page may only contain embedded objects or formatting that OneNote does not return as plain text.
        </p>
      )}
    </div>
  );
}
