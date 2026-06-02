import { Suspense } from "react";
import { CenteredLoadingState } from "@/components/feedback/CenteredLoadingState";
import { Sidebar } from "@/components/layout/Sidebar";
import { requireDashboardSession } from "@/features/auth/server/session";

interface ProtectedAppShellProps {
  children: React.ReactNode;
}

async function ProtectedShellContent({ children }: { children: React.ReactNode }) {
  const session = await requireDashboardSession();

  return (
    <>
      <Sidebar user={session.user} />
      <main className="flex-1 overflow-y-auto">
        <div className="container mx-auto max-w-[1400px] px-4 py-6 md:px-8">
          {children}
        </div>
      </main>
    </>
  );
}

export function ProtectedAppShell({
  children,
}: ProtectedAppShellProps) {
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Suspense fallback={<CenteredLoadingState message="Loading..." minHeightClassName="min-h-screen" />}>
        <ProtectedShellContent>{children}</ProtectedShellContent>
      </Suspense>
    </div>
  );
}
