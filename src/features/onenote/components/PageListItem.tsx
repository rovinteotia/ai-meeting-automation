"use client";

import { FileText, Trash2 } from "lucide-react";
import { formatRelativeTime } from "@/features/onenote/components/notebook-details.utils";
import type { OneNotePageSummary } from "@/features/onenote/types";

interface PageListItemProps {
  page: OneNotePageSummary;
  isActive: boolean;
  onSelect: (pageId: string) => void;
  onDelete: (page: OneNotePageSummary) => void;
}

export function PageListItem({ page, isActive, onSelect, onDelete }: PageListItemProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(page.id)}
      className={`block w-full rounded-2xl border px-4 py-3 text-left transition-colors ${
        isActive
          ? "border-primary/30 bg-primary/5"
          : "border-border/70 bg-background hover:bg-muted/40"
      }`}
    >
      <div className="group/page flex items-start gap-3">
        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{page.title}</div>
          <div suppressHydrationWarning className="truncate text-xs text-muted-foreground mt-0.5">
            Updated {formatRelativeTime(page.lastModifiedDateTime)}
          </div>
        </div>
        <span
          role="button"
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onDelete(page); }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onDelete(page); }
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground opacity-0 transition hover:bg-muted group-hover/page:opacity-100"
          aria-label={`Delete ${page.title}`}
        >
          <Trash2 className="h-4 w-4" />
        </span>
      </div>
    </button>
  );
}
