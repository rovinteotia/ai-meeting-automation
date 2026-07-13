"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Edit3,
  MoreHorizontal,
  Share2,
  Star,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui";
import { buildNotebookDetailHref } from "@/features/onenote/lib/notebook-routes";
import { formatRelativeTime } from "@/features/onenote/components/notebook-details.utils";
import type { OneNoteNotebookSummary } from "@/features/onenote/types";

interface NotebookCardProps {
  notebook: OneNoteNotebookSummary;
  onRename: (notebook: OneNoteNotebookSummary) => void;
  onDelete: (notebook: OneNoteNotebookSummary) => void;
}

export function NotebookCard({ notebook, onRename, onDelete }: NotebookCardProps) {
  const sectionSummary =
    notebook.sectionCount === null
      ? formatRelativeTime(notebook.lastModifiedDateTime, undefined, "Recently created")
      : `${notebook.sectionCount} sections - ${formatRelativeTime(
          notebook.lastModifiedDateTime,
          undefined,
          "Recently created"
        )}`;

  return (
    <Card className="group border-none p-5 shadow-sm ring-1 ring-border/50 transition-all hover:-translate-y-0.5 hover:ring-primary/30 hover:shadow-md">
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-sm transition-transform group-hover:scale-110">
            <BookOpen className="h-6 w-6" />
          </div>
          <div className="flex items-center gap-2">
            {notebook.isDefault ? (
              <Badge className="bg-primary text-primary-foreground hover:bg-primary/90">
                Default
              </Badge>
            ) : null}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground"
                  aria-label={`Notebook actions for ${notebook.displayName}`}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem 
                  className="gap-2" 
                  onClick={() => onRename(notebook)}
                  disabled={notebook.id === "db-backed-transcripts"}
                >
                  <Edit3 className="h-4 w-4" />
                  Rename
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="gap-2 text-destructive focus:text-destructive"
                  onClick={() => onDelete(notebook)}
                  disabled={notebook.isDefault || notebook.id === "db-backed-transcripts"}
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="space-y-1">
          <h3 className="line-clamp-2 font-bold tracking-tight">
            {notebook.displayName}
          </h3>
          <p className="text-xs text-muted-foreground">{sectionSummary}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {notebook.isShared ? (
            <Badge variant="outline" className="gap-1">
              <Share2 className="h-3 w-3" />
              Shared
            </Badge>
          ) : null}
          {notebook.isDefault ? (
            <Badge variant="outline" className="gap-1">
              <Star className="h-3 w-3" />
              Primary
            </Badge>
          ) : null}
        </div>

        <div className="pt-2">
          <Button variant="outline" className="w-full justify-between" asChild>
            <Link href={buildNotebookDetailHref(notebook.displayName)}>
              <span>Open Notebook</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </Card>
  );
}
