"use client";

import { useEffect, useState } from "react";
import { AdaptiveFeedCard } from "./AdaptiveFeedCard";
import { AdaptiveFeedCardSkeleton } from "./AdaptiveFeedCardSkeleton";
import { BlogFeed } from "../types";
import { logErrorTrace } from "@/shared/observability/error-trace";

export function AdaptiveFeedsList() {
  const [feeds, setFeeds] = useState<BlogFeed[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchFeeds() {
      try {
        const res = await fetch('/api/feeds');
        if (res.ok) {
          const data = await res.json();
          setFeeds(data);
        }
      } catch (error) {
        logErrorTrace("Error fetching feeds", error);
      } finally {
        setLoading(false);
      }
    }
    
    fetchFeeds();
  }, []);

  return (
    <section className="lg:col-span-2 space-y-4">
      <div className="flex items-center border-b pb-2">
        <h2 className="text-xl font-medium text-foreground">Latest Tech Insights</h2>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
        {loading ? (
          <>
            <AdaptiveFeedCardSkeleton />
            <AdaptiveFeedCardSkeleton />
            <AdaptiveFeedCardSkeleton />
            <AdaptiveFeedCardSkeleton />
          </>
        ) : feeds.length > 0 ? (
          feeds.map(feed => (
            <AdaptiveFeedCard key={feed._id || feed.id} blog={feed} />
          ))
        ) : (
          <div className="p-8 text-center border border-dashed rounded-md text-muted-foreground">
            <p>No feeds available. The background sync will populate this shortly.</p>
          </div>
        )}
      </div>
    </section>
  );
}
