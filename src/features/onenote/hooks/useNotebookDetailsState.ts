"use client";

import * as React from "react";
import type { NotebookDetailsPageData, OneNotePageContent, OneNotePageSummary, OneNoteSectionSummary } from "@/features/onenote/types";
import { useNotebookCache } from "@/features/onenote/hooks/useNotebookCache";

export interface NotebookDetailsState {
  localSections: OneNoteSectionSummary[];
  activeSectionId: string | null;
  activePageId: string | null;
  pagesCache: Record<string, OneNotePageSummary[]>;
  pageContentCache: Record<string, OneNotePageContent>;
  isLoadingPages: boolean;
  isLoadingPageContent: boolean;
  activeSection: OneNoteSectionSummary | null;
  activePages: OneNotePageSummary[];
  activePage: OneNotePageSummary | null;
  activePageContent: OneNotePageContent | null;
  activePagesError: string | null;
  activePageError: string | null;
  selectSection: (sectionId: string) => void;
  selectPage: (sectionId: string, pageId: string) => void;
  handleSectionCreated: (section: OneNoteSectionSummary) => void;
  handlePageCreated: (sectionId: string, page: OneNotePageSummary) => void;
  handlePageUpdated: (sectionId: string, pageId: string, updates: Partial<OneNotePageContent>) => void;
  handlePageDeleted: (sectionId: string, pageId: string) => void;
  handleSectionCleared: (sectionId: string) => void;
}

/** MongoDB ObjectIDs are exactly 24 hex characters */
function isLikelyMongoId(value: string | null | undefined): boolean {
  return typeof value === "string" && /^[0-9a-f]{24}$/i.test(value);
}

export function useNotebookDetailsState(data: NotebookDetailsPageData): NotebookDetailsState {
  const { sections, selectedSection, selectedPage } = data;

  const [localSections, setLocalSections] = React.useState<OneNoteSectionSummary[]>(sections);
  React.useEffect(() => {
    const timer = setTimeout(() => setLocalSections(sections), 0);
    return () => clearTimeout(timer);
  }, [sections]);

  const [activeSectionId, setActiveSectionId] = React.useState<string | null>(selectedSection?.id ?? sections[0]?.id ?? null);
  const [activePageId, setActivePageId] = React.useState<string | null>(selectedPage?.id ?? null);

  const cache = useNotebookCache(data, activeSectionId);

  const updateUrl = React.useCallback((sectionId?: string | null, pageId?: string | null) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (sectionId) {
      const sectionName = localSections.find(s => s.id === sectionId)?.displayName || sectionId;
      params.set("section", sectionName);
    }
    if (pageId && sectionId) {
      const pages = cache.pagesCacheRef.current[sectionId] || [];
      const pageTitle = pages.find(p => p.id === pageId)?.title || pageId;
      params.set("page", pageTitle);
    } else if (pageId) {
      params.set("page", pageId);
    }
    window.history.pushState(null, "", `${window.location.pathname}?${params.toString()}`);
  }, [localSections, cache.pagesCacheRef]);

  const handleFetchPages = React.useCallback(async (sectionId: string, autoSelectPageId?: string | null) => {
    const fetchedPages = await cache.fetchPages(sectionId);
    let targetPageId = autoSelectPageId;
    if (targetPageId) {
      const resolved = fetchedPages.find(p => p.title === targetPageId || p.id === targetPageId)?.id;
      if (resolved) targetPageId = resolved;
    }
    if (targetPageId === undefined) targetPageId = fetchedPages[0]?.id ?? null;
    if (targetPageId) {
      setActivePageId(targetPageId);
      updateUrl(sectionId, targetPageId);
      if (!cache.pageContentCacheRef.current[targetPageId]) cache.fetchPageContent(targetPageId, sectionId);
    } else {
      setActivePageId(null);
      updateUrl(sectionId, null);
    }
  }, [cache, updateUrl]);

  const selectSection = React.useCallback((sectionId: string) => {
    setActiveSectionId(sectionId);
    setActivePageId(null);
    updateUrl(sectionId, null);
    const cached = cache.pagesCacheRef.current[sectionId];
    if (cached) {
      const firstPage = cached[0]?.id ?? null;
      if (firstPage) {
        setActivePageId(firstPage);
        updateUrl(sectionId, firstPage);
        if (!cache.pageContentCacheRef.current[firstPage]) cache.fetchPageContent(firstPage, sectionId);
      }
    } else {
      handleFetchPages(sectionId);
    }
  }, [handleFetchPages, cache, updateUrl]);

  const selectPage = React.useCallback((sectionId: string, pageId: string) => {
    setActiveSectionId(sectionId);
    setActivePageId(pageId);
    updateUrl(sectionId, pageId);
    if (!cache.pageContentCacheRef.current[pageId]) cache.fetchPageContent(pageId, sectionId);
  }, [cache, updateUrl]);

  React.useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const sectionParam = params.get("section");
      const pageParam = params.get("page");
      if (sectionParam) {
        const sectionId = localSections.find(s => s.displayName === sectionParam || s.id === sectionParam)?.id || sectionParam;
        setActiveSectionId(sectionId);
        if (cache.pagesCacheRef.current[sectionId]) {
          const pages = cache.pagesCacheRef.current[sectionId];
          const pageId = pageParam ? (pages.find(p => p.title === pageParam || p.id === pageParam)?.id || pageParam) : null;
          setActivePageId(pageId);
          if (pageId && !cache.pageContentCacheRef.current[pageId]) cache.fetchPageContent(pageId, sectionId);
        } else {
          handleFetchPages(sectionId, pageParam);
        }
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [handleFetchPages, cache]);

  React.useEffect(() => {
    if (activeSectionId && !cache.pagesCacheRef.current[activeSectionId] && !cache.pagesErrorsRef.current[activeSectionId] && !cache.isLoadingPages) {
      const timer = setTimeout(() => handleFetchPages(activeSectionId, activePageId), 0);
      return () => clearTimeout(timer);
    }
  }, [activeSectionId, cache, handleFetchPages, activePageId]);

  React.useEffect(() => {
    // Only auto-fetch page content if the activePageId looks like a real MongoDB ObjectID.
    // If the page was opened via a URL with ?page=PageTitle (a title string, not an ObjectID),
    // we must wait for handleFetchPages to resolve the title to a real ID first, otherwise
    // the /api/transcripts/weeks/[id] route will fail with findById("PageTitle") returning null.
    if (
      activePageId &&
      isLikelyMongoId(activePageId) &&
      !cache.pageContentCacheRef.current[activePageId] &&
      !cache.pageErrorsRef.current[activePageId] &&
      !cache.isLoadingPageContent
    ) {
      cache.fetchPageContent(activePageId, activeSectionId);
    }
  }, [activePageId, cache, activeSectionId]);

  const handleSectionCreated = React.useCallback((section: OneNoteSectionSummary) => {
    setLocalSections((prev) => prev.some((s) => s.id === section.id) ? prev : [...prev, section]);
    selectSection(section.id);
  }, [selectSection]);

  const handlePageCreated = React.useCallback((sectionId: string, page: OneNotePageSummary) => {
    cache.addPageToCache(sectionId, page);
    selectPage(sectionId, page.id);
  }, [cache, selectPage]);

  const handlePageUpdated = React.useCallback((sectionId: string, pageId: string, updates: Partial<OneNotePageContent>) => {
    cache.updatePageInCaches(sectionId, pageId, updates);
  }, [cache]);

  const handlePageDeleted = React.useCallback((sectionId: string, pageId: string) => {
    cache.removePageFromCaches(sectionId, pageId);
  }, [cache]);

  const handleSectionCleared = React.useCallback((sectionId: string) => {
    cache.clearSectionPages(sectionId);
    if (activeSectionId === sectionId) {
      setActivePageId(null);
      updateUrl(sectionId, null);
    }
  }, [cache, activeSectionId, updateUrl]);

  return {
    localSections, activeSectionId, activePageId,
    pagesCache: cache.pagesCache, pageContentCache: cache.pageContentCache,
    isLoadingPages: cache.isLoadingPages, isLoadingPageContent: cache.isLoadingPageContent,
    activeSection: activeSectionId ? localSections.find((s) => s.id === activeSectionId) || null : null,
    activePages: activeSectionId ? cache.pagesCache[activeSectionId] ?? [] : [],
    activePage: activeSectionId && activePageId ? (cache.pagesCache[activeSectionId] ?? []).find((p) => p.id === activePageId) || null : null,
    activePageContent: activePageId ? cache.pageContentCache[activePageId] || null : null,
    activePagesError: activeSectionId ? cache.pagesErrors[activeSectionId] ?? null : null,
    activePageError: activePageId ? cache.pageErrors[activePageId] ?? null : null,
    selectSection, selectPage, handleSectionCreated, handlePageCreated, handlePageUpdated, handlePageDeleted, handleSectionCleared,
  };
}
