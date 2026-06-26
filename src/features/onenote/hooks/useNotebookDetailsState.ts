"use client";

import * as React from "react";
import type {
  NotebookDetailsPageData,
  OneNotePageContent,
  OneNotePageSummary,
  OneNoteSectionSummary,
} from "@/features/onenote/types";

/** All state and derived values managed by NotebookDetailsView */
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
  handlePageDeleted: (sectionId: string, pageId: string) => void;
  handleSectionCleared: (sectionId: string) => void;
}

export function useNotebookDetailsState(
  data: NotebookDetailsPageData
): NotebookDetailsState {
  const {
    sections,
    selectedSection,
    selectedPage,
    selectedPageContent,
    pagesError,
    pageError,
  } = data;

  const [localSections, setLocalSections] = React.useState<OneNoteSectionSummary[]>(sections);

  React.useEffect(() => {
    setLocalSections(sections);
  }, [sections]);

  const [activeSectionId, setActiveSectionId] = React.useState<string | null>(
    selectedSection?.id ?? sections[0]?.id ?? null
  );
  const [activePageId, setActivePageId] = React.useState<string | null>(
    selectedPage?.id ?? null
  );

  const [pagesCache, setPagesCache] = React.useState<Record<string, OneNotePageSummary[]>>(() => {
    if (selectedSection?.id && sections && sections.length > 0) {
      return { [selectedSection.id]: data.pages };
    }
    return {};
  });

  const [pageContentCache, setPageContentCache] = React.useState<Record<string, OneNotePageContent>>(() => {
    if (selectedPage?.id && selectedPageContent) {
      return { [selectedPage.id]: selectedPageContent };
    }
    return {};
  });

  // Stable refs for cache reads inside callbacks
  const pagesCacheRef = React.useRef(pagesCache);
  pagesCacheRef.current = pagesCache;
  const pageContentCacheRef = React.useRef(pageContentCache);
  pageContentCacheRef.current = pageContentCache;

  const [pagesErrors, setPagesErrors] = React.useState<Record<string, string | null>>(() => {
    if (selectedSection?.id && pagesError) {
      return { [selectedSection.id]: pagesError };
    }
    return {};
  });

  const [pageErrors, setPageErrors] = React.useState<Record<string, string | null>>(() => {
    if (selectedPage?.id && pageError) {
      return { [selectedPage.id]: pageError };
    }
    return {};
  });

  const pagesErrorsRef = React.useRef(pagesErrors);
  pagesErrorsRef.current = pagesErrors;
  const pageErrorsRef = React.useRef(pageErrors);
  pageErrorsRef.current = pageErrors;

  const [isLoadingPages, setIsLoadingPages] = React.useState(false);
  const [isLoadingPageContent, setIsLoadingPageContent] = React.useState(false);

  React.useEffect(() => {
    if (selectedSection?.id && data.pages && data.pages.length > 0) {
      setPagesCache((prev) => ({ ...prev, [selectedSection.id]: data.pages }));
      if (pagesError) {
        setPagesErrors((prev) => ({ ...prev, [selectedSection.id]: pagesError }));
      }
    }
  }, [data.pages, selectedSection?.id, pagesError]);

  React.useEffect(() => {
    if (selectedPage?.id && selectedPageContent) {
      setPageContentCache((prev) => ({ ...prev, [selectedPage.id]: selectedPageContent }));
      if (pageError) {
        setPageErrors((prev) => ({ ...prev, [selectedPage.id]: pageError }));
      }
    }
  }, [selectedPageContent, selectedPage?.id, pageError]);

  const updateUrl = React.useCallback((sectionId?: string | null, pageId?: string | null) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (sectionId) params.set("section", sectionId);
    if (pageId) params.set("page", pageId);
    window.history.pushState(null, "", `${window.location.pathname}?${params.toString()}`);
  }, []);

  const fetchPageContent = React.useCallback(async (pageId: string) => {
    setIsLoadingPageContent(true);
    try {
      const response = await fetch(`/api/onenote/pages/${encodeURIComponent(pageId)}`);
      if (!response.ok) throw new Error("Failed to fetch page content.");
      const fetched = await response.json();
      if (!fetched.pageContent) throw new Error("Page content could not be found.");
      setPageContentCache((prev) => ({ ...prev, [pageId]: fetched.pageContent }));
      setPageErrors((prev) => ({ ...prev, [pageId]: null }));
    } catch (err: unknown) {
      setPageErrors((prev) => ({
        ...prev,
        [pageId]: err instanceof Error ? err.message : "We could not load this page right now.",
      }));
    } finally {
      setIsLoadingPageContent(false);
    }
  }, []);

  const fetchPages = React.useCallback(
    async (sectionId: string, autoSelectPageId?: string | null) => {
      setIsLoadingPages(true);
      try {
        const response = await fetch(`/api/onenote/sections/${encodeURIComponent(sectionId)}/pages`);
        if (!response.ok) throw new Error("Failed to fetch pages.");
        const fetched = await response.json();
        const fetchedPages = fetched.pages ?? [];

        setPagesCache((prev) => ({ ...prev, [sectionId]: fetchedPages }));
        setPagesErrors((prev) => ({ ...prev, [sectionId]: null }));

        let targetPageId = autoSelectPageId;
        if (targetPageId === undefined) targetPageId = fetchedPages[0]?.id ?? null;

        if (targetPageId) {
          setActivePageId(targetPageId);
          updateUrl(sectionId, targetPageId);
          if (!pageContentCacheRef.current[targetPageId]) fetchPageContent(targetPageId);
        } else {
          setActivePageId(null);
          updateUrl(sectionId, null);
        }
      } catch (err: unknown) {
        setPagesErrors((prev) => ({
          ...prev,
          [sectionId]: err instanceof Error ? err.message : "We could not load pages for this section.",
        }));
      } finally {
        setIsLoadingPages(false);
      }
    },
    [fetchPageContent, updateUrl]
  );

  const selectSection = React.useCallback(
    (sectionId: string) => {
      setActiveSectionId(sectionId);
      setActivePageId(null);
      updateUrl(sectionId, null);

      const cached = pagesCacheRef.current[sectionId];
      if (cached) {
        const firstPage = cached[0]?.id ?? null;
        if (firstPage) {
          setActivePageId(firstPage);
          updateUrl(sectionId, firstPage);
          if (!pageContentCacheRef.current[firstPage]) fetchPageContent(firstPage);
        }
      } else {
        fetchPages(sectionId);
      }
    },
    [fetchPages, fetchPageContent, updateUrl]
  );

  const selectPage = React.useCallback(
    (sectionId: string, pageId: string) => {
      setActiveSectionId(sectionId);
      setActivePageId(pageId);
      updateUrl(sectionId, pageId);
      if (!pageContentCacheRef.current[pageId]) fetchPageContent(pageId);
    },
    [fetchPageContent, updateUrl]
  );

  React.useEffect(() => {
    const handlePopState = () => {
      const searchParams = new URLSearchParams(window.location.search);
      const section = searchParams.get("section");
      const page = searchParams.get("page");

      if (section) {
        setActiveSectionId(section);
        const cached = pagesCacheRef.current[section];
        if (cached) {
          setActivePageId(page);
          if (page && !pageContentCacheRef.current[page]) fetchPageContent(page);
        } else {
          fetchPages(section, page);
        }
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [fetchPages, fetchPageContent]);

  React.useEffect(() => {
    if (
      activeSectionId &&
      !pagesCacheRef.current[activeSectionId] &&
      !pagesErrorsRef.current[activeSectionId] &&
      !isLoadingPages
    ) {
      fetchPages(activeSectionId, activePageId);
    }
  }, [activeSectionId, isLoadingPages, fetchPages, activePageId]);

  React.useEffect(() => {
    if (
      activePageId &&
      !pageContentCacheRef.current[activePageId] &&
      !pageErrorsRef.current[activePageId] &&
      !isLoadingPageContent
    ) {
      fetchPageContent(activePageId);
    }
  }, [activePageId, isLoadingPageContent, fetchPageContent]);

  const handleSectionCreated = React.useCallback(
    (section: OneNoteSectionSummary) => {
      setLocalSections((prev) =>
        prev.some((s) => s.id === section.id) ? prev : [...prev, section]
      );
      selectSection(section.id);
    },
    [selectSection]
  );

  const handlePageCreated = React.useCallback(
    (sectionId: string, page: OneNotePageSummary) => {
      setPagesCache((prev) => {
        const sectionPages = prev[sectionId] ?? [];
        const updated = sectionPages.some((p) => p.id === page.id)
          ? sectionPages
          : [...sectionPages, page];
        return { ...prev, [sectionId]: updated };
      });
      selectPage(sectionId, page.id);
    },
    [selectPage]
  );

  const handlePageDeleted = React.useCallback((sectionId: string, pageId: string) => {
    setPagesCache((prev) => {
      const sectionPages = prev[sectionId] ?? [];
      return { ...prev, [sectionId]: sectionPages.filter((p) => p.id !== pageId) };
    });
    setPageContentCache((prev) => {
      const copy = { ...prev };
      delete copy[pageId];
      return copy;
    });
  }, []);

  const handleSectionCleared = React.useCallback(
    (sectionId: string) => {
      setPagesCache((prev) => ({ ...prev, [sectionId]: [] }));
      if (activeSectionId === sectionId) {
        setActivePageId(null);
        updateUrl(sectionId, null);
      }
    },
    [activeSectionId, updateUrl]
  );

  const activeSection = React.useMemo(
    () => localSections.find((s) => s.id === activeSectionId) || null,
    [localSections, activeSectionId]
  );

  const activePages = React.useMemo(
    () => (activeSectionId ? pagesCache[activeSectionId] ?? [] : []),
    [pagesCache, activeSectionId]
  );

  const activePage = React.useMemo(
    () => (activeSectionId && activePageId ? activePages.find((p) => p.id === activePageId) || null : null),
    [activePages, activePageId, activeSectionId]
  );

  const activePageContent = React.useMemo(
    () => (activePageId ? pageContentCache[activePageId] || null : null),
    [pageContentCache, activePageId]
  );

  const activePagesError = React.useMemo(
    () => (activeSectionId ? pagesErrors[activeSectionId] ?? null : null),
    [pagesErrors, activeSectionId]
  );

  const activePageError = React.useMemo(
    () => (activePageId ? pageErrors[activePageId] ?? null : null),
    [pageErrors, activePageId]
  );

  return {
    localSections,
    activeSectionId,
    activePageId,
    pagesCache,
    pageContentCache,
    isLoadingPages,
    isLoadingPageContent,
    activeSection,
    activePages,
    activePage,
    activePageContent,
    activePagesError,
    activePageError,
    selectSection,
    selectPage,
    handleSectionCreated,
    handlePageCreated,
    handlePageDeleted,
    handleSectionCleared,
  };
}
