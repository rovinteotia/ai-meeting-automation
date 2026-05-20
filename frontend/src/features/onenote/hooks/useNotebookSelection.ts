"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { buildNotebookDetailHref } from "@/features/onenote/lib/notebook-routes";

export function useNotebookSelection(notebookId: string) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = React.useTransition();

  const sectionId = searchParams.get("section");
  const pageId = searchParams.get("page");

  const navigateToSelection = React.useCallback(
    (nextSectionId?: string | null, nextPageId?: string | null) => {
      const href = buildNotebookDetailHref(
        notebookId,
        nextSectionId ?? undefined,
        nextPageId ?? undefined
      );

      startTransition(() => {
        router.push(href, { scroll: false });
      });
    },
    [notebookId, router]
  );

  const selectSection = React.useCallback(
    (nextSectionId?: string | null) => {
      navigateToSelection(nextSectionId, null);
    },
    [navigateToSelection]
  );

  const selectPage = React.useCallback(
    (nextSectionId: string, nextPageId?: string | null) => {
      navigateToSelection(nextSectionId, nextPageId);
    },
    [navigateToSelection]
  );

  return {
    sectionId,
    pageId,
    isPending,
    navigateToSelection,
    selectSection,
    selectPage,
  };
}
