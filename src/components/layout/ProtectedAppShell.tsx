import { Suspense } from "react";
import { CenteredLoadingState } from "@/components/feedback";
import { ClientAppShell } from "@/components/layout/ClientAppShell";
import { requireDashboardSession } from "@/features/auth/server/session";

interface ProtectedAppShellProps {
  children: React.ReactNode;
}

async function ProtectedShellContent({ children }: { children: React.ReactNode }) {
  const session = await requireDashboardSession();

  return (
    <ClientAppShell user={session.user}>
      {children}
    </ClientAppShell>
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
