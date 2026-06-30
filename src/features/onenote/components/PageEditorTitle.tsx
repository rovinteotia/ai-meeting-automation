"use client";

import * as React from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui";
import { updateOneNotePageTitleAction } from "@/features/onenote/actions/onenote.action";
import type { OneNotePageContent } from "@/features/onenote/types";

interface PageEditorTitleProps {
  pageId: string;
  title: string;
  onPageUpdated?: (pageId: string, updates: Partial<OneNotePageContent>) => void;
}

export function PageEditorTitle({ pageId, title, onPageUpdated }: PageEditorTitleProps) {
  const router = useRouter();
  const [isEditing, setIsEditing] = React.useState(false);
  const [tempTitle, setTempTitle] = React.useState(title);
  const [isSaving, startSaving] = React.useTransition();

  const handleSave = () => {
    const trimmed = tempTitle.trim();
    if (!trimmed || trimmed === title || isSaving) {
      setIsEditing(false);
      setTempTitle(title);
      return;
    }

    startSaving(async () => {
      const result = await updateOneNotePageTitleAction({ pageId, title: trimmed });
      if (!result.success) {
        toast.error(result.error ?? "Failed to update page title.");
        setTempTitle(title);
        setIsEditing(false);
        return;
      }
      onPageUpdated?.(pageId, { title: trimmed, lastModifiedDateTime: new Date().toISOString() });
      setIsEditing(false);
      toast.success("Page title updated.");
      router.refresh();
    });
  };

  if (isEditing) {
    return (
      <input
        autoFocus
        value={tempTitle}
        onChange={(e) => setTempTitle(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); handleSave(); }
          if (e.key === "Escape") { setTempTitle(title); setIsEditing(false); }
        }}
        onBlur={() => { if (!isSaving) handleSave(); }}
        className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-3xl font-bold tracking-tight outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setIsEditing(true)}
      className="flex min-w-0 items-center gap-2 text-left"
    >
      <h2 className="truncate text-3xl font-bold tracking-tight">{title}</h2>
      <Pencil className="h-4 w-4 shrink-0 text-muted-foreground" />
    </button>
  );
}
