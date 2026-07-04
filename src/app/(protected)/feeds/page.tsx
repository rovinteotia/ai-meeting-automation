import { HeaderSearch } from "@/features/feeds/components/HeaderSearch";
import { AdaptiveFeedsList } from "@/features/feeds/components/AdaptiveFeedsList";
import { getAuthSession } from "@/features/auth/server/session";

export default async function FeedsPage() {
  const session = await getAuthSession();

  return (
    <div className="max-w-[1200px] mx-auto p-6 space-y-6 bg-background min-h-screen text-foreground">
      {/* Dynamic Greeting Section */}
      <HeaderSearch userName={session?.user?.name} />

      {/* Dynamic AI-Powered RSS Feeds */}
      <div className="w-full">
        <AdaptiveFeedsList />
      </div>
    </div>
  );
}
