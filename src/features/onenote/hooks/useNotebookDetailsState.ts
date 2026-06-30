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

export function useNotebookDetailsState(data: NotebookDetailsPageData): NotebookDetailsState {
  const { sections, selectedSection, selectedPage } = data;

  const [localSections, setLocalSections] = React.useState<OneNoteSectionSummary[]>(sections);
  React.useEffect(() => { setLocalSections(sections); }, [sections]);

  const [activeSectionId, setActiveSectionId] = React.useState<string | null>(selectedSection?.id ?? sections[0]?.id ?? null);
  const [activePageId, setActivePageId] = React.useState<string | null>(selectedPage?.id ?? null);

  const cache = useNotebookCache(data, activeSectionId);

  const updateUrl = React.useCallback((sectionId?: string | null, pageId?: string | null) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (sectionId) params.set("section", sectionId);
    if (pageId) params.set("page", pageId);
    window.history.pushState(null, "", `${window.location.pathname}?${params.toString()}`);
  }, []);

  const handleFetchPages = React.useCallback(async (sectionId: string, autoSelectPageId?: string | null) => {
    const fetchedPages = await cache.fetchPages(sectionId);
    let targetPageId = autoSelectPageId;
    if (targetPageId === undefined) targetPageId = fetchedPages[0]?.id ?? null;
    if (targetPageId) {
      setActivePageId(targetPageId);
      updateUrl(sectionId, targetPageId);
      if (!cache.pageContentCacheRef.current[targetPageId]) cache.fetchPageContent(targetPageId, sectionId);
    } else {
      setActivePageId(null);
      updateUrl(sectionId, null);
    }
  }, [cache.fetchPages, cache.fetchPageContent, cache.pageContentCacheRef, updateUrl]);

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
  }, [handleFetchPages, cache.fetchPageContent, cache.pagesCacheRef, cache.pageContentCacheRef, updateUrl]);

  const selectPage = React.useCallback((sectionId: string, pageId: string) => {
    setActiveSectionId(sectionId);
    setActivePageId(pageId);
    updateUrl(sectionId, pageId);
    if (!cache.pageContentCacheRef.current[pageId]) cache.fetchPageContent(pageId, sectionId);
  }, [cache.fetchPageContent, cache.pageContentCacheRef, updateUrl]);

  React.useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const section = params.get("section");
      const page = params.get("page");
      if (section) {
        setActiveSectionId(section);
        if (cache.pagesCacheRef.current[section]) {
          setActivePageId(page);
          if (page && !cache.pageContentCacheRef.current[page]) cache.fetchPageContent(page, section);
        } else {
          handleFetchPages(section, page);
        }
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [handleFetchPages, cache.fetchPageContent, cache.pagesCacheRef, cache.pageContentCacheRef]);

  React.useEffect(() => {
    if (activeSectionId && !cache.pagesCacheRef.current[activeSectionId] && !cache.pagesErrorsRef.current[activeSectionId] && !cache.isLoadingPages) {
      handleFetchPages(activeSectionId, activePageId);
    }
  }, [activeSectionId, cache.isLoadingPages, cache.pagesCacheRef, cache.pagesErrorsRef, handleFetchPages, activePageId]);

  React.useEffect(() => {
    if (activePageId && !cache.pageContentCacheRef.current[activePageId] && !cache.pageErrorsRef.current[activePageId] && !cache.isLoadingPageContent) {
      cache.fetchPageContent(activePageId, activeSectionId);
    }
  }, [activePageId, cache.isLoadingPageContent, cache.pageContentCacheRef, cache.pageErrorsRef, cache.fetchPageContent, activeSectionId]);

  const handleSectionCreated = React.useCallback((section: OneNoteSectionSummary) => {
    setLocalSections((prev) => prev.some((s) => s.id === section.id) ? prev : [...prev, section]);
    selectSection(section.id);
  }, [selectSection]);

  const handlePageCreated = React.useCallback((sectionId: string, page: OneNotePageSummary) => {
    cache.addPageToCache(sectionId, page);
    selectPage(sectionId, page.id);
  }, [cache.addPageToCache, selectPage]);

  const handlePageUpdated = React.useCallback((sectionId: string, pageId: string, updates: Partial<OneNotePageContent>) => {
    cache.updatePageInCaches(sectionId, pageId, updates);
  }, [cache.updatePageInCaches]);

  const handlePageDeleted = React.useCallback((sectionId: string, pageId: string) => {
    cache.removePageFromCaches(sectionId, pageId);
  }, [cache.removePageFromCaches]);

  const handleSectionCleared = React.useCallback((sectionId: string) => {
    cache.clearSectionPages(sectionId);
    if (activeSectionId === sectionId) {
      setActivePageId(null);
      updateUrl(sectionId, null);
    }
  }, [cache.clearSectionPages, activeSectionId, updateUrl]);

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
