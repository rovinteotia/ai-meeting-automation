
"use client";

import { ArrowUpRight } from "lucide-react";
import { Badge, Button, Separator } from "@/components/ui";
import { useRelativeTimeTicker } from "@/hooks/useRelativeTimeTicker";
import { formatRelativeTime } from "@/features/onenote/components/notebook-details.utils";
import { PageEditorTitle } from "@/features/onenote/components/PageEditorTitle";
import { PageEditorContent } from "@/features/onenote/components/PageEditorContent";
import type { OneNotePageContent, OneNotePageSummary } from "@/features/onenote/types";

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
  const now = useRelativeTimeTicker();
  const effectiveUpdatedAt = pageContent?.lastModifiedDateTime
    ?? page.lastModifiedDateTime;

  return (
    <div className="flex h-full flex-col space-y-6 overflow-hidden">
      <div className="shrink-0 space-y-4">
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{sectionName}</Badge>
          <Badge variant="default" className="gap-1.5">
            <span className="text-[10px] uppercase tracking-[0.16em] text-primary-foreground/70">Updated</span>
            <span suppressHydrationWarning>{formatRelativeTime(effectiveUpdatedAt, now)}</span>
          </Badge>
          <Badge variant="default" className="gap-1.5">
            <span className="text-[10px] uppercase tracking-[0.16em] text-primary-foreground/70">Created</span>
            <span suppressHydrationWarning>{formatRelativeTime(page.createdDateTime, now)}</span>
          </Badge>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <PageEditorTitle
              pageId={page.id}
              title={page.title}
              onPageUpdated={onPageUpdated}
            />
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

      <div className="flex-1 overflow-y-auto pr-2 no-scrollbar">
        <PageEditorContent
          pageId={page.id}
          pageTitle={page.title}
          pageContent={pageContent}
          pageError={pageError}
          onPageUpdated={onPageUpdated}
        />
      </div>
    </div>
  );
}
