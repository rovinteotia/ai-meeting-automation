"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { AdaptiveFeedCard } from "./AdaptiveFeedCard";
import { AdaptiveFeedCardSkeleton } from "./AdaptiveFeedCardSkeleton";
import { BlogFeed } from "../types";

interface FeedsResponse {
  feeds: BlogFeed[];
  personalized: boolean;
  trendingCount: number;
}

export function AdaptiveFeedsList() {
  const [feeds, setFeeds] = useState<BlogFeed[]>([]);
  const [personalized, setPersonalized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  const loadFeeds = useCallback(async (all = false) => {
    setLoading(true);
    try {
      const url = all ? '/api/feeds?all=1' : '/api/feeds';
      const res = await fetch(url, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json() as FeedsResponse;
        setFeeds(data.feeds ?? []);
        setPersonalized(Boolean(data.personalized));
      }
    } catch (error) {
      console.error('Error fetching feeds', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeeds(showAll);

    async function refreshAfterAnalysis() {
      try {
        await fetch('/api/feeds/analyze', { method: 'POST', credentials: 'include' });
        await loadFeeds(showAll);
      } catch (error) {
        console.error('Error analyzing feeds', error);
      }
    }

    void refreshAfterAnalysis();

    const handler = () => loadFeeds(showAll);
    window.addEventListener('evaluationComplete', handler);
    return () => window.removeEventListener('evaluationComplete', handler);
  }, [showAll, loadFeeds]);

  const handleToggle = () => {
    const next = !showAll;
    setShowAll(next);
  };

  const sortedFeeds = useMemo(() => {
    if (feeds.length === 0) return feeds;
    return [...feeds].sort((a, b) => {
      const aT = a.isTrending ? 1 : 0;
      const bT = b.isTrending ? 1 : 0;
      if (bT !== aT) return bT - aT;
      const aTime = a.published_at ? new Date(a.published_at).getTime() : 0;
      const bTime = b.published_at ? new Date(b.published_at).getTime() : 0;
      return bTime - aTime;
    });
  }, [feeds]);

  return (
    <section className="lg:col-span-2 space-y-4">
      <div className="flex items-center justify-between border-b pb-2">
        <div>
          <h2 className="text-xl font-bold text-foreground">Timeline</h2>
          <p className="text-sm text-muted-foreground mt-0.5 flex items-center gap-2">
            {personalized && !showAll
              ? "Feeds are personalized based on your self-evaluation top skills."
              : "Latest tech blogs from your workspace feeds."}
            {personalized && !showAll && (
              <button
                onClick={handleToggle}
                className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-muted hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-colors"
                aria-label="Show all feeds"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
            {showAll && (
              <button
                onClick={handleToggle}
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                Back to personalized
              </button>
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
        {loading ? (
          <>
            <AdaptiveFeedCardSkeleton />
            <AdaptiveFeedCardSkeleton />
            <AdaptiveFeedCardSkeleton />
            <AdaptiveFeedCardSkeleton />
          </>
        ) : sortedFeeds.length > 0 ? (
          sortedFeeds.map((feed) => (
            <AdaptiveFeedCard key={feed._id || feed.id} blog={feed} />
          ))
        ) : (
          <div className="p-12 text-center text-muted-foreground col-span-1 md:col-span-2 border border-dashed rounded-md">
            <p>No feeds available. The background sync will populate this shortly.</p>
          </div>
        )}
      </div>
    </section>
  );
}
