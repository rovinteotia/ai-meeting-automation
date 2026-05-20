"use client";

import * as React from "react";
import { BookOpen, FolderPlus, LayoutPanelLeft, Trash2 } from "lucide-react";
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
import { useNotebookSelection } from "@/features/onenote/hooks/useNotebookSelection";
import { buildNotebookDetailHref } from "@/features/onenote/lib/notebook-routes";
import type { OneNoteSectionSummary } from "@/features/onenote/types";

interface SectionsPanelProps {
  notebookId: string;
  notebookName: string;
  sections: OneNoteSectionSummary[];
  selectedSection: OneNoteSectionSummary | null;
  selectedPageId: string | null;
}

export function SectionsPanel({
  notebookId,
  notebookName,
  sections,
  selectedSection,
  selectedPageId,
}: SectionsPanelProps) {
  const router = useRouter();
  const { isPending, selectSection } = useNotebookSelection(notebookId);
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

      router.push(
        buildNotebookDetailHref(notebookId, result.section?.id),
        { scroll: false }
      );
      router.refresh();
    });
  };

  const handleDeleteSection = () => {
    if (!pendingDeleteSection || isDeletingSection) {
      return;
    }

    const remainingSections = sections.filter(
      (section) => section.id !== pendingDeleteSection.id
    );
    const deletingActiveSection = pendingDeleteSection.id === selectedSection?.id;
    const nextSectionId = deletingActiveSection
      ? (remainingSections[0]?.id ?? null)
      : (selectedSection?.id ?? null);
    const nextPageId = deletingActiveSection ? null : selectedPageId;

    startDeletingSection(async () => {
      const result = await deleteOneNoteSectionAction({
        sectionId: pendingDeleteSection.id,
      });

      if (!result.success) {
        toast.error(result.error ?? "Failed to delete section.");
        return;
      }

      toast.success(`Section "${pendingDeleteSection.displayName}" deleted.`);
      setPendingDeleteSection(null);
      router.push(
        buildNotebookDetailHref(notebookId, nextSectionId ?? undefined, nextPageId ?? undefined),
        { scroll: false }
      );
      router.refresh();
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
              {sections.length} sections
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
                  onClick={() => selectSection(section.id)}
                  className={`block h-auto w-full rounded-2xl px-4 py-3 text-left ${
                    isActive ? "bg-secondary" : "hover:bg-muted/40"
                  }`}
                  disabled={isPending}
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
                      aria-label={`Delete ${section.displayName}`}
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
            <AlertDialogTitle>Delete section</AlertDialogTitle>
            <AlertDialogDescription>
              Delete &quot;{pendingDeleteSection?.displayName ?? "this section"}&quot; and its pages?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              onClick={() => setPendingDeleteSection(null)}
              disabled={isDeletingSection}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteSection}
              disabled={!pendingDeleteSection || isDeletingSection}
            >
              {isDeletingSection ? "Deleting..." : "Delete Section"}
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
