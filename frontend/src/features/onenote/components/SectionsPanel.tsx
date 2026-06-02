"use client";

import * as React from "react";
import { BookOpen, ExternalLink, FolderPlus, LayoutPanelLeft, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from "@/components/ui";
import { createOneNoteSectionAction, deleteOneNoteSectionAction } from "@/features/onenote/actions/onenote.action";
import { formatRelativeTime } from "@/features/onenote/components/notebook-details.utils";
import type { OneNoteSectionSummary } from "@/features/onenote/types";

interface SectionsPanelProps {
  notebookId: string;
  notebookName: string;
  sections: OneNoteSectionSummary[];
  selectedSection: OneNoteSectionSummary | null;
  selectedPageId: string | null;
  /** Called immediately after a section is created (optimistic). */
  onSectionCreated?: (section: OneNoteSectionSummary) => void;
  onSectionSelect?: (sectionId: string) => void;
  onSectionCleared?: (sectionId: string) => void;
}

export function SectionsPanel({
  notebookId,
  notebookName,
  sections,
  selectedSection,
  selectedPageId,
  onSectionCreated,
  onSectionSelect,
  onSectionCleared,
}: SectionsPanelProps) {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = React.useState(false);
  const [sectionName, setSectionName] = React.useState("");
  const [pendingDeleteSection, setPendingDeleteSection] =
    React.useState<OneNoteSectionSummary | null>(null);
  const [isCreatingSection, startCreatingSection] = React.useTransition();
  const [isDeletingSection, startDeletingSection] = React.useTransition();

  const handleCreateSection = () => {
    if (!sectionName.trim() || isCreatingSection) {
      return;
    }

    startCreatingSection(async () => {
      const result = await createOneNoteSectionAction({
        notebookId,
        displayName: sectionName.trim(),
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to create section.");
        return;
      }

      toast.success(`Section "${result.section?.displayName ?? sectionName.trim()}" created.`);
      setSectionName("");
      setIsCreateDialogOpen(false);

      // Optimistic update and selection: add and select the new section immediately.
      if (result.section) {
        onSectionCreated?.(result.section);
      }
    });
  };

  const handleClearSection = () => {
    if (!pendingDeleteSection || isDeletingSection) {
      return;
    }

    startDeletingSection(async () => {
      const result = await deleteOneNoteSectionAction({
        sectionId: pendingDeleteSection.id,
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to clear section pages.");
        return;
      }

      const deletedPageCount = result.deletedPageCount ?? 0;
      toast.success(
        deletedPageCount > 0
          ? `Cleared ${deletedPageCount} page${deletedPageCount === 1 ? "" : "s"} from "${pendingDeleteSection.displayName}".`
          : `"${pendingDeleteSection.displayName}" is already empty.`
      );
      
      const clearedSectionId = pendingDeleteSection.id;
      setPendingDeleteSection(null);

      // Notify parent to clear pages cache for this section
      onSectionCleared?.(clearedSectionId);
    });
  };

  return (
    <>
      <div className="border-b border-border/60 p-5 lg:border-r lg:border-b-0">
        <div className="mb-5 flex items-start gap-3">
          <div className="rounded-[18px] bg-amber-100 p-3 text-amber-700">
            <BookOpen className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="line-clamp-2 text-2xl font-bold tracking-tight">
              {notebookName}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {sections.length} section{sections.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>

        <Button
          className="mb-4 w-full justify-start gap-2"
          onClick={() => setIsCreateDialogOpen(true)}
        >
          <FolderPlus className="h-4 w-4" />
          Add section
        </Button>

        <div className="space-y-2">
          {sections.length > 0 ? (
            sections.map((section) => {
              const isActive = section.id === selectedSection?.id;

              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => onSectionSelect?.(section.id)}
                  className={`block h-auto w-full rounded-2xl px-4 py-3 text-left ${
                    isActive ? "bg-secondary" : "hover:bg-muted/40"
                  }`}
                >
                  <div className="group/section flex w-full items-start gap-3">
                    <LayoutPanelLeft className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="min-w-0 flex-1 text-left">
                      <div className="truncate font-medium">{section.displayName}</div>
                      <div className="text-xs text-muted-foreground">
                        Updated {formatRelativeTime(section.lastModifiedDateTime)}
                      </div>
                    </div>
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setPendingDeleteSection(section);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          event.stopPropagation();
                          setPendingDeleteSection(section);
                        }
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground opacity-0 transition hover:bg-background group-hover/section:opacity-100"
                      aria-label={`Clear ${section.displayName}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </span>
                  </div>
                </button>
              );
            })
          ) : (
            <EmptyColumnState
              icon={<LayoutPanelLeft className="h-5 w-5" />}
              title="No sections yet"
              description="Create a section to start organizing notes in this notebook."
            />
          )}
        </div>
      </div>

      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create section</DialogTitle>
            <DialogDescription>
              Add a new section inside this notebook.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 py-2">
            <label htmlFor="section-name" className="block text-sm font-medium text-foreground">
              Section name
            </label>
            <Input
              id="section-name"
              value={sectionName}
              onChange={(event) => setSectionName(event.target.value)}
              placeholder="Example: Sprint Notes"
              maxLength={80}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsCreateDialogOpen(false)}
              disabled={isCreatingSection}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateSection}
              disabled={!sectionName.trim() || isCreatingSection}
            >
              {isCreatingSection ? "Creating..." : "Create Section"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(pendingDeleteSection)}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDeleteSection(null);
          }
        }}
      >
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Clear section pages</AlertDialogTitle>
            <AlertDialogDescription>
              Delete all pages inside &quot;{pendingDeleteSection?.displayName ?? "this section"}&quot;?
              Microsoft Graph supports deleting pages, but the section tab itself must be removed in OneNote.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {pendingDeleteSection?.webUrl ? (
              <Button asChild variant="outline" disabled={isDeletingSection}>
                <a
                  href={pendingDeleteSection.webUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink className="h-4 w-4" />
                  Open in OneNote
                </a>
              </Button>
            ) : null}
            <Button
              variant="outline"
              onClick={() => setPendingDeleteSection(null)}
              disabled={isDeletingSection}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleClearSection}
              disabled={!pendingDeleteSection || isDeletingSection}
            >
              {isDeletingSection ? "Clearing..." : "Clear Pages"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function EmptyColumnState({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 p-4 text-sm text-muted-foreground">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-background text-foreground">
        {icon}
      </div>
      <p className="font-medium text-foreground">{title}</p>
      <p className="mt-1 leading-6">{description}</p>
    </div>
  );
}
