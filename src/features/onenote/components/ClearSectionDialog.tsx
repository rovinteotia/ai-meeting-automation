"use client";

import { ExternalLink } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
} from "@/components/ui";
import type { OneNoteSectionSummary } from "@/features/onenote/types";

interface ClearSectionDialogProps {
  section: OneNoteSectionSummary | null;
  onOpenChange: (open: boolean) => void;
  onClear: () => void;
  isClearing: boolean;
}

export function ClearSectionDialog({ section, onOpenChange, onClear, isClearing }: ClearSectionDialogProps) {
  return (
    <AlertDialog
      open={Boolean(section)}
      onOpenChange={(open) => { if (!open) onOpenChange(false); }}
    >
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>Clear section pages</AlertDialogTitle>
          <AlertDialogDescription>
            {section?.webUrl ? (
              <>
                Delete all pages inside &quot;{section?.displayName ?? "this section"}&quot;?
                Microsoft Graph supports deleting pages, but the section tab itself must be removed in OneNote.
              </>
            ) : (
              <>
                Delete all transcript summaries inside &quot;{section?.displayName ?? "this section"}&quot;?
                This action cannot be undone.
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {section?.webUrl ? (
            <Button asChild variant="outline" disabled={isClearing}>
              <a href={section.webUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" />
                Open in OneNote
              </a>
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isClearing}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onClear} disabled={!section || isClearing}>
            {isClearing ? "Clearing..." : "Clear Pages"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
