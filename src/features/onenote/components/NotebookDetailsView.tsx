"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";

import { Button, Card, Skeleton } from "@/components/ui";
import { PageEditor } from "@/features/onenote/components/PageEditor";
import { PagesPanel } from "@/features/onenote/components/PagesPanel";
import { SectionsPanel } from "@/features/onenote/components/SectionsPanel";
import type {
  NotebookDetailsPageData,
  OneNotePageContent,
  OneNotePageSummary,
  OneNoteSectionSummary,
} from "@/features/onenote/types";
import { ROUTES } from "@/shared/config/constants";

export function NotebookDetailsView({
  notebook,
  sections,
  pages,
  selectedSection,
  selectedPage,
  selectedPageContent,
  loadError,
  pagesError,
  pageError,
}: NotebookDetailsPageData) {
  // Optimistic local sections — seeded from server prop
  const [localSections, setLocalSections] = React.useState<OneNoteSectionSummary[]>(sections);

  // Sync with server prop whenever it changes (e.g. after refresh/initial load).
  React.useEffect(() => {
    setLocalSections(sections);
  }, [sections]);

  // Client-side selection state
  const [activeSectionId, setActiveSectionId] = React.useState<string | null>(
    selectedSection?.id ?? sections[0]?.id ?? null
  );
  const [activePageId, setActivePageId] = React.useState<string | null>(
    selectedPage?.id ?? null
  );

  // In-memory client caches for pages list and page contents
  const [pagesCache, setPagesCache] = React.useState<Record<string, OneNotePageSummary[]>>(() => {
    if (selectedSection?.id && pages && pages.length > 0) {
      return { [selectedSection.id]: pages };
    }
    return {};
  });

  const [pageContentCache, setPageContentCache] = React.useState<Record<string, OneNotePageContent>>(() => {
    if (selectedPage?.id && selectedPageContent) {
      return { [selectedPage.id]: selectedPageContent };
    }
    return {};
  });

  // Stable refs for cache reads inside callbacks — avoids recreating stable
  // callbacks every time a cache entry is added, which would otherwise cascade
  // into popstate listener teardown/re-registration and unnecessary child re-renders.
  const pagesCacheRef = React.useRef(pagesCache);
  pagesCacheRef.current = pagesCache;
  const pageContentCacheRef = React.useRef(pageContentCache);
  pageContentCacheRef.current = pageContentCache;

  // Client-side errors state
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

  // Loading states
  const [isLoadingPages, setIsLoadingPages] = React.useState(false);
  const [isLoadingPageContent, setIsLoadingPageContent] = React.useState(false);

  // Sync caches when server props change (e.g. on hard reload / first render)
  React.useEffect(() => {
    if (selectedSection?.id && pages && pages.length > 0) {
      setPagesCache((prev) => ({ ...prev, [selectedSection.id]: pages }));
      if (pagesError) {
        setPagesErrors((prev) => ({ ...prev, [selectedSection.id]: pagesError }));
      }
    }
  }, [pages, selectedSection?.id, pagesError]);

  React.useEffect(() => {
    if (selectedPage?.id && selectedPageContent) {
      setPageContentCache((prev) => ({ ...prev, [selectedPage.id]: selectedPageContent }));
      if (pageError) {
        setPageErrors((prev) => ({ ...prev, [selectedPage.id]: pageError }));
      }
    }
  }, [selectedPageContent, selectedPage?.id, pageError]);

  // Synchronize browser URL parameters without triggering full server re-renders
  const updateUrl = React.useCallback((sectionId?: string | null, pageId?: string | null) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (sectionId) {
      params.set("section", sectionId);
    }
    if (pageId) {
      params.set("page", pageId);
    }
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.pushState(null, "", newUrl);
  }, []);

  // Fetch page content on-demand
  const fetchPageContent = React.useCallback(async (pageId: string) => {
    setIsLoadingPageContent(true);
    try {
      const response = await fetch(`/api/onenote/pages/${encodeURIComponent(pageId)}`);
      if (!response.ok) {
        throw new Error("Failed to fetch page content.");
      }
      const data = await response.json();
      if (!data.pageContent) {
        throw new Error("Page content could not be found.");
      }

      setPageContentCache((prev) => ({ ...prev, [pageId]: data.pageContent }));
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

  // Fetch pages inside a section on-demand
  const fetchPages = React.useCallback(
    async (sectionId: string, autoSelectPageId?: string | null) => {
      setIsLoadingPages(true);
      try {
        const response = await fetch(
          `/api/onenote/sections/${encodeURIComponent(sectionId)}/pages`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch pages.");
        }
        const data = await response.json();
        const fetchedPages = data.pages ?? [];

        setPagesCache((prev) => ({ ...prev, [sectionId]: fetchedPages }));
        setPagesErrors((prev) => ({ ...prev, [sectionId]: null }));

        // Decide which page to select
        let targetPageId = autoSelectPageId;
        if (targetPageId === undefined) {
          targetPageId = fetchedPages[0]?.id ?? null;
        }

        if (targetPageId) {
          setActivePageId(targetPageId);
          updateUrl(sectionId, targetPageId);
          if (!pageContentCacheRef.current[targetPageId]) {
            fetchPageContent(targetPageId);
          }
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
    // pageContentCache intentionally omitted — read via ref to keep this callback stable.
    [fetchPageContent, updateUrl]
  );

  // Selection actions
  const selectSection = React.useCallback(
    (sectionId: string) => {
      setActiveSectionId(sectionId);
      setActivePageId(null);
      updateUrl(sectionId, null);

      // Read from refs so this callback stays stable across cache updates.
      const cached = pagesCacheRef.current[sectionId];
      if (cached) {
        const firstPage = cached[0]?.id ?? null;
        if (firstPage) {
          setActivePageId(firstPage);
          updateUrl(sectionId, firstPage);
          if (!pageContentCacheRef.current[firstPage]) {
            fetchPageContent(firstPage);
          }
        }
      } else {
        fetchPages(sectionId);
      }
    },
    // pagesCache / pageContentCache intentionally omitted — read via refs.
    [fetchPages, fetchPageContent, updateUrl]
  );

  const selectPage = React.useCallback(
    (sectionId: string, pageId: string) => {
      setActiveSectionId(sectionId);
      setActivePageId(pageId);
      updateUrl(sectionId, pageId);

      // Read from ref so this callback stays stable across cache updates.
      if (!pageContentCacheRef.current[pageId]) {
        fetchPageContent(pageId);
      }
    },
    // pageContentCache intentionally omitted — read via ref.
    [fetchPageContent, updateUrl]
  );

  // Listen to browser Back/Forward navigation.
  // Reads caches from refs so the listener is never torn down and re-created
  // on cache updates — only when the stable callbacks themselves change.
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
          if (page && !pageContentCacheRef.current[page]) {
            fetchPageContent(page);
          }
        } else {
          fetchPages(section, page);
        }
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  // pagesCache / pageContentCache intentionally omitted — read via refs.
  }, [fetchPages, fetchPageContent]);

  // Fetch pages automatically if not already cached and activeSectionId is set.
  // Reads from the ref so this effect does not re-run when the cache is populated
  // (we only care about changes to activeSectionId, isLoadingPages, or activePageId).
  React.useEffect(() => {
    if (activeSectionId && !pagesCacheRef.current[activeSectionId] && !isLoadingPages) {
      fetchPages(activeSectionId, activePageId);
    }
  // pagesCache intentionally omitted — read via ref to avoid re-running on every page load.
  }, [activeSectionId, isLoadingPages, fetchPages, activePageId]);

  // Fetch page content automatically if not already cached and activePageId is set.
  // Reads from the ref so this effect does not re-run on every cache update —
  // only when activePageId or isLoadingPageContent changes.
  React.useEffect(() => {
    if (activePageId && !pageContentCacheRef.current[activePageId] && !isLoadingPageContent) {
      fetchPageContent(activePageId);
    }
  // pageContentCache intentionally omitted — read via ref to avoid re-running on every content load.
  }, [activePageId, isLoadingPageContent, fetchPageContent]);

  // Optimistic handler callbacks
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
      const updated = sectionPages.filter((p) => p.id !== pageId);
      return { ...prev, [sectionId]: updated };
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

  // Computations
  const activeSection = React.useMemo(() => {
    return localSections.find((s) => s.id === activeSectionId) || null;
  }, [localSections, activeSectionId]);

  const activePages = React.useMemo(() => {
    if (!activeSectionId) return [];
    return pagesCache[activeSectionId] ?? [];
  }, [pagesCache, activeSectionId]);

  const activePage = React.useMemo(() => {
    if (!activeSectionId || !activePageId) return null;
    return activePages.find((p) => p.id === activePageId) || null;
  }, [activePages, activePageId, activeSectionId]);

  const activePageContent = React.useMemo(() => {
    if (!activePageId) return null;
    return pageContentCache[activePageId] || null;
  }, [pageContentCache, activePageId]);

  const activePagesError = React.useMemo(() => {
    if (!activeSectionId) return null;
    return pagesErrors[activeSectionId] ?? null;
  }, [pagesErrors, activeSectionId]);

  const activePageError = React.useMemo(() => {
    if (!activePageId) return null;
    return pageErrors[activePageId] ?? null;
  }, [pageErrors, activePageId]);

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" className="w-fit rounded-full px-3">
          <Link href={ROUTES.NOTEBOOK}>
            <ArrowLeft className="h-4 w-4" />
            Back to notebooks
          </Link>
        </Button>
      </div>

      <Card className="rounded-[28px] border border-border/70 shadow-none">
        <div className="grid min-h-[680px] lg:grid-cols-[280px_280px_minmax(0,1fr)]">
          <SectionsPanel
            notebookId={notebook.id}
            notebookName={notebook.displayName}
            sections={localSections}
            selectedSection={activeSection}
            onSectionCreated={handleSectionCreated}
            onSectionSelect={selectSection}
            onSectionCleared={handleSectionCleared}
          />

          <PagesPanel
            selectedSection={activeSection}
            pages={activePages}
            selectedPage={activePage}
            pagesError={activePagesError}
            isLoading={isLoadingPages}
            onPageCreated={(page) => {
              if (activeSectionId) {
                handlePageCreated(activeSectionId, page);
              }
            }}
            onPageDeleted={(pageId) => {
              if (activeSectionId) {
                handlePageDeleted(activeSectionId, pageId);
              }
            }}
            onPageSelect={selectPage}
          />

          <div className="p-6">
            {loadError ? (
              <Card className="border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 shadow-none">
                {loadError}
              </Card>
            ) : activeSection ? (
              isLoadingPages || isLoadingPageContent ? (
                <div className="space-y-4">
                  <Skeleton className="h-8 w-1/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                </div>
              ) : activePage ? (
                <PageEditor
                  key={`${activePage.id}:${activePage.lastModifiedDateTime ?? ""}:${activePage.title}`}
                  sectionName={activeSection.displayName}
                  page={activePage}
                  pageContent={activePageContent}
                  pageError={activePageError}
                />
              ) : (
                <NotebookEmptyCanvas
                  title="Select a page"
                  description="Choose a page from this section or create a new one to start writing."
                />
              )
            ) : (
              <NotebookEmptyCanvas
                title="Select a section"
                description="Choose a section from the left to view its pages and edit notes."
              />
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

function NotebookEmptyCanvas({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-[420px] flex-col items-start justify-start gap-4 rounded-[24px] border border-dashed border-border/80 bg-muted/10 p-8">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
        <Info className="h-6 w-6" />
      </div>
      <div className="space-y-2">
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="max-w-xl text-sm leading-7 text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
