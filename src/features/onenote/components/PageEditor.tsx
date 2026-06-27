"use client";

import * as React from "react";
import { ArrowUpRight, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Badge, Button, Card, Separator } from "@/components/ui";
import {
  updateOneNotePageContentAction,
  updateOneNotePageTitleAction,
} from "@/features/onenote/actions/onenote.action";
import { formatRelativeTime, getEffectiveUpdatedAt } from "@/features/onenote/components/notebook-details.utils";
import type {
  OneNotePageContent,
  OneNotePageSummary,
} from "@/features/onenote/types";

interface PageEditorProps {
  sectionName: string;
  page: OneNotePageSummary;
  pageContent: OneNotePageContent | null;
  pageError: string | null;
  onPageUpdated?: (pageId: string, updates: Partial<OneNotePageContent>) => void;
}

export function PageEditor({
  sectionName,
  page,
  pageContent,
  pageError,
  onPageUpdated,
}: PageEditorProps) {
  const router = useRouter();
  const [isEditingTitle, setIsEditingTitle] = React.useState(false);
  const [tempTitle, setTempTitle] = React.useState(page.title);
  const [isEditingContent, setIsEditingContent] = React.useState(false);
  const [draftContent, setDraftContent] = React.useState(pageContent?.contentText ?? "");
  const [isSavingTitle, startSavingTitle] = React.useTransition();
  const [isSavingContent, startSavingContent] = React.useTransition();
  const [optimisticUpdatedAt, setOptimisticUpdatedAt] = React.useOptimistic(
    page.lastModifiedDateTime,
    (_previous, nextValue: string | null) => nextValue
  );

  const handleSaveTitle = () => {
    const trimmedTitle = tempTitle.trim();

    if (!trimmedTitle || trimmedTitle === page.title || isSavingTitle) {
      setIsEditingTitle(false);
      setTempTitle(page.title);
      return;
    }

    startSavingTitle(async () => {
      const result = await updateOneNotePageTitleAction({
        pageId: page.id,
        title: trimmedTitle,
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to update page title.");
        setTempTitle(page.title);
        setIsEditingTitle(false);
        return;
      }

      const nowIso = new Date().toISOString();
      setOptimisticUpdatedAt(nowIso);
      onPageUpdated?.(page.id, { title: trimmedTitle, lastModifiedDateTime: nowIso });
      setIsEditingTitle(false);
      toast.success("Page title updated.");
      router.refresh();
    });
  };

  const handleSaveContent = () => {
    if (isSavingContent || draftContent === (pageContent?.contentText ?? "")) {
      setIsEditingContent(false);
      return;
    }

    startSavingContent(async () => {
      const result = await updateOneNotePageContentAction({
        pageId: page.id,
        content: draftContent,
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to update page content.");
        return;
      }

      const nowIso = new Date().toISOString();
      setOptimisticUpdatedAt(nowIso);
      onPageUpdated?.(page.id, { lastModifiedDateTime: nowIso, contentText: draftContent });
      setIsEditingContent(false);
      toast.success("Page content updated.");
      router.refresh();
    });
  };

  const now = useRelativeTimeTicker();
  const effectiveUpdatedAt = optimisticUpdatedAt ?? getEffectiveUpdatedAt(page);

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{sectionName}</Badge>
          <Badge variant="secondary" className="gap-1.5">
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Updated
            </span>
            <span>{formatRelativeTime(effectiveUpdatedAt, now)}</span>
          </Badge>
          <Badge variant="secondary" className="gap-1.5">
            <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Created
            </span>
            <span>{formatRelativeTime(page.createdDateTime, now)}</span>
          </Badge>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            {isEditingTitle ? (
              <input
                autoFocus
                value={tempTitle}
                onChange={(event) => setTempTitle(event.target.value)}
                onFocus={(event) => event.currentTarget.select()}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handleSaveTitle();
                  }

                  if (event.key === "Escape") {
                    setTempTitle(page.title);
                    setIsEditingTitle(false);
                  }
                }}
                onBlur={() => {
                  if (!isSavingTitle) {
                    handleSaveTitle();
                  }
                }}
                className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-3xl font-bold tracking-tight outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            ) : (
              <button
                type="button"
                onClick={() => setIsEditingTitle(true)}
                className="flex min-w-0 items-center gap-2 text-left"
              >
                <h2 className="truncate text-3xl font-bold tracking-tight">{page.title}</h2>
                <Pencil className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button>
            )}
          </div>

          {page.webUrl ? (
            <Button asChild variant="outline" className="rounded-full px-4">
              <a href={page.webUrl} target="_blank" rel="noreferrer">
                <ArrowUpRight className="h-4 w-4" />
                Open in OneNote Web
              </a>
            </Button>
          ) : null}
        </div>

        <Separator />
      </div>

      {pageError ? (
        <Card className="border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 shadow-none">
          {pageError}
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Page content
            </div>
            {isEditingContent ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDraftContent(pageContent?.contentText ?? "");
                    setIsEditingContent(false);
                  }}
                  disabled={isSavingContent}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveContent}
                  disabled={isSavingContent}
                >
                  {isSavingContent ? "Saving..." : "Save changes"}
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => setIsEditingContent(true)}
              >
                <Pencil className="h-4 w-4" />
                Edit content
              </Button>
            )}
          </div>

          {isEditingContent ? (
            <div className="space-y-3">
              <textarea
                value={draftContent}
                onChange={(event) => setDraftContent(event.target.value)}
                className="min-h-[240px] w-full resize-y rounded-2xl border border-border bg-background px-4 py-3 text-sm leading-7 text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
                placeholder={`Start writing in ${page.title}...`}
                disabled={isSavingContent}
              />
              <p className="text-xs text-muted-foreground">
                Line breaks are preserved. Rich OneNote formatting is simplified to plain
                text here for reliable inline editing.
              </p>
            </div>
          ) : pageContent?.contentText ? (
            <div className="whitespace-pre-wrap break-words text-sm leading-7 text-foreground/90">
              {pageContent.contentText}
            </div>
          ) : (
            <p className="text-sm leading-7 text-muted-foreground">
              No readable content was found for {page.title}. The page may only contain
              embedded objects or formatting that OneNote does not return as plain text.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function useRelativeTimeTicker() {
  const [now, setNow] = React.useState(() => Date.now());

  React.useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(Date.now());
    }, 30_000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, []);

  return now;
}
