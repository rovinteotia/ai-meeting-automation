"use client";

import { Badge, Separator } from "@/components/ui";
import { useRelativeTimeTicker } from "@/hooks/useRelativeTimeTicker";
import { formatRelativeTime } from "@/features/onenote/components/notebook-details.utils";
import { PageEditorContent } from "@/features/onenote/components/PageEditorContent";
import type { OneNotePageContent, OneNotePageSummary } from "@/features/onenote/types";

interface PageEditorProps {
  sectionName: string;
  page: OneNotePageSummary;
  pageContent: OneNotePageContent | null;
  pageError: string | null;
}

export function PageEditor({ sectionName, page, pageContent, pageError }: PageEditorProps) {
  const now = useRelativeTimeTicker();
  const effectiveUpdatedAt = pageContent?.lastModifiedDateTime ?? page.lastModifiedDateTime;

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

        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{page.title}</h1>
        </div>

        <Separator />
      </div>

      <div className="flex-1 overflow-y-auto pr-2 no-scrollbar">
        <PageEditorContent
          pageId={page.id}
          pageTitle={page.title}
          pageContent={pageContent}
          pageError={pageError}
        />
      </div>
    </div>
  );
}
