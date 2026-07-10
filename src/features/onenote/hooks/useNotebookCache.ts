"use client";

import * as React from "react";
import type { NotebookDetailsPageData, OneNotePageContent, OneNotePageSummary } from "@/features/onenote/types";
import { APP_CONFIG } from "@/shared/config/constants";

function getTime(d?: { lastModifiedDateTime?: string | null } | null): number {
  return d?.lastModifiedDateTime ? new Date(d.lastModifiedDateTime).getTime() : 0;
}

export function useNotebookCache(data: NotebookDetailsPageData, activeSectionId: string | null) {
  const [pagesCache, setPagesCache] = React.useState<Record<string, OneNotePageSummary[]>>(
    () => data.selectedSection?.id && data.pages?.length ? { [data.selectedSection.id]: data.pages } : {},
  );
  const [pageContentCache, setPageContentCache] = React.useState<Record<string, OneNotePageContent>>(
    () => data.selectedPage?.id && data.selectedPageContent ? { [data.selectedPage.id]: data.selectedPageContent } : {},
  );
  const pagesCacheRef = React.useRef(pagesCache);
  pagesCacheRef.current = pagesCache;
  const pageContentCacheRef = React.useRef(pageContentCache);
  pageContentCacheRef.current = pageContentCache;

  const [pagesErrors, setPagesErrors] = React.useState<Record<string, string | null>>(
    () => data.selectedSection?.id && data.pagesError ? { [data.selectedSection.id]: data.pagesError } : {},
  );
  const [pageErrors, setPageErrors] = React.useState<Record<string, string | null>>(
    () => data.selectedPage?.id && data.pageError ? { [data.selectedPage.id]: data.pageError } : {},
  );
  const pagesErrorsRef = React.useRef(pagesErrors);
  pagesErrorsRef.current = pagesErrors;
  const pageErrorsRef = React.useRef(pageErrors);
  pageErrorsRef.current = pageErrors;

  const [isLoadingPages, setIsLoadingPages] = React.useState(false);
  const [isLoadingPageContent, setIsLoadingPageContent] = React.useState(false);

  React.useEffect(() => {
    const sectionId = data.selectedSection?.id;
    const serverPages = data.pages;
    const pagesErr = data.pagesError;
    if (sectionId && serverPages?.length) {
      setPagesCache((prev) => {
        const cached = prev[sectionId];
        return {
          ...prev,
          [sectionId]: cached
            ? serverPages.map((sp) => {
                const cp = cached.find((p) => p.id === sp.id);
                return !cp ? sp : getTime(cp) > getTime(sp) ? cp : sp;
              })
            : serverPages,
        };
      });
      if (pagesErr) setPagesErrors((prev) => ({ ...prev, [sectionId]: pagesErr }));
    }
  }, [data.pages, data.selectedSection?.id, data.pagesError]);

  React.useEffect(() => {
    const pageId = data.selectedPage?.id;
    const pageContent = data.selectedPageContent;
    const pageErr = data.pageError;
    if (pageId && pageContent) {
      setPageContentCache((prev) => {
        const cached = prev[pageId];
        if (!cached || getTime(cached) <= getTime(pageContent)) {
          return { ...prev, [pageId]: pageContent };
        }
        return prev;
      });
      if (pageErr) setPageErrors((prev) => ({ ...prev, [pageId]: pageErr }));
    }
    if (activeSectionId && pageContent) {
      setPagesCache((prev) => {
        const sectionPages = prev[activeSectionId];
        if (!sectionPages) return { ...prev, [activeSectionId]: [pageContent] };
        const existing = sectionPages.find((p) => p.id === pageContent.id);
        if (existing && getTime(existing) > getTime(pageContent)) return prev;
        return {
          ...prev,
          [activeSectionId]: sectionPages.map((p) =>
            p.id === pageContent.id ? { ...p, ...pageContent } : p,
          ),
        };
      });
    }
  }, [data.selectedPageContent, data.selectedPage?.id, data.pageError, activeSectionId]);

  const syncServerPageIntoPagesCache = React.useCallback((sectionId: string, serverPage: OneNotePageSummary) => {
    setPagesCache((prev) => {
      const sectionPages = prev[sectionId];
      if (!sectionPages) return prev;
      const cached = sectionPages.find((p) => p.id === serverPage.id);
      if (!cached || getTime(cached) > getTime(serverPage)) return prev;
      return { ...prev, [sectionId]: sectionPages.map((p) => (p.id === serverPage.id ? { ...p, ...serverPage } : p)) };
    });
  }, []);

  const fetchPageContent = React.useCallback(async (pageId: string, sectionId?: string | null) => {
    setIsLoadingPageContent(true);
    try {
      const endpoint = APP_CONFIG.ONENOTE_PUBLISHING_ENABLED
        ? `/api/onenote/pages/${encodeURIComponent(pageId)}`
        : `/api/transcripts/weeks/${encodeURIComponent(pageId)}`;
      const response = await fetch(endpoint);
      if (!response.ok) throw new Error("Failed to fetch page content.");
      const fetched = await response.json();
      if (!fetched.pageContent) throw new Error("Page content could not be found.");
      setPageContentCache((prev) => ({ ...prev, [pageId]: fetched.pageContent }));
      setPageErrors((prev) => ({ ...prev, [pageId]: null }));
      if (sectionId) syncServerPageIntoPagesCache(sectionId, fetched.pageContent);
    } catch (err: unknown) {
      setPageErrors((prev) => ({
        ...prev,
        [pageId]: err instanceof Error ? err.message : "We could not load this page right now.",
      }));
    } finally {
      setIsLoadingPageContent(false);
    }
  }, [syncServerPageIntoPagesCache]);

  const fetchPages = React.useCallback(async (sectionId: string) => {
    setIsLoadingPages(true);
    try {
      const endpoint = APP_CONFIG.ONENOTE_PUBLISHING_ENABLED
        ? `/api/onenote/sections/${encodeURIComponent(sectionId)}/pages`
        : `/api/transcripts/series/${encodeURIComponent(sectionId)}/weeks`;
      const response = await fetch(endpoint);
      if (!response.ok) throw new Error("Failed to fetch pages.");
      const fetched = await response.json();
      const fetchedPages: OneNotePageSummary[] = fetched.pages ?? [];
      setPagesCache((prev) => ({ ...prev, [sectionId]: fetchedPages }));
      pagesCacheRef.current = { ...pagesCacheRef.current, [sectionId]: fetchedPages };
      setPagesErrors((prev) => ({ ...prev, [sectionId]: null }));
      return fetchedPages;
    } catch (err: unknown) {
      setPagesErrors((prev) => ({
        ...prev,
        [sectionId]: err instanceof Error ? err.message : "We could not load pages for this section.",
      }));
      return [];
    } finally {
      setIsLoadingPages(false);
    }
  }, []);

  const addPageToCache = React.useCallback((sectionId: string, page: OneNotePageSummary) => {
    setPagesCache((prev) => {
      const sectionPages = prev[sectionId] ?? [];
      if (sectionPages.some((p) => p.id === page.id)) return prev;
      const newPages = [...sectionPages, page];
      pagesCacheRef.current = { ...pagesCacheRef.current, [sectionId]: newPages };
      return { ...prev, [sectionId]: newPages };
    });
  }, []);

  const updatePageInCaches = React.useCallback(
    (sectionId: string, pageId: string, updates: Partial<OneNotePageContent>) => {
      setPagesCache((prev) => {
        const sectionPages = prev[sectionId] ?? [];
        const { ...summaryUpdates } = updates;
        const newPages = sectionPages.map((p) => (p.id === pageId ? { ...p, ...summaryUpdates } : p));
        pagesCacheRef.current = { ...pagesCacheRef.current, [sectionId]: newPages };
        return { ...prev, [sectionId]: newPages };
      });
      setPageContentCache((prev) => {
        const cached = prev[pageId];
        return cached ? { ...prev, [pageId]: { ...cached, ...updates } } : prev;
      });
    },
    [],
  );

  const removePageFromCaches = React.useCallback((sectionId: string, pageId: string) => {
    setPagesCache((prev) => {
      const newPages = (prev[sectionId] ?? []).filter((p) => p.id !== pageId);
      pagesCacheRef.current = { ...pagesCacheRef.current, [sectionId]: newPages };
      return { ...prev, [sectionId]: newPages };
    });
    setPageContentCache((prev) => {
      const copy = { ...prev };
      delete copy[pageId];
      return copy;
    });
  }, []);

  const clearSectionPages = React.useCallback((sectionId: string) => {
    setPagesCache((prev) => ({ ...prev, [sectionId]: [] }));
  }, []);

  return {
    pagesCache, pageContentCache, pagesErrors, pageErrors,
    pagesCacheRef, pageContentCacheRef, pagesErrorsRef, pageErrorsRef,
    isLoadingPages, isLoadingPageContent,
    fetchPages, fetchPageContent, syncServerPageIntoPagesCache,
    addPageToCache, updatePageInCaches, removePageFromCaches, clearSectionPages,
  };
}
