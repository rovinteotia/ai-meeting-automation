// PPR is enabled globally via cacheComponents: true in next.config.ts (Next.js 16.x).
// Per-route `experimental_ppr` exports are incompatible with the global flag — removed.
// Ref: NEXTJS15_BEST_PRACTICES.md §1
import { Sidebar } from "@/components/layout/Sidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="container mx-auto py-6 px-4 md:px-8 max-w-[1400px]">
          {children}
        </div>
      </main>
    </div>
  );
}
