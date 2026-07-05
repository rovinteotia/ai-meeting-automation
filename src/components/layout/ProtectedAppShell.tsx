import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { ClientAppShell } from "@/components/layout/ClientAppShell";
import { requireDashboardSession } from "@/features/auth/server/session";

interface ProtectedAppShellProps {
  children: React.ReactNode;
}

// Async shell content — must be wrapped in Suspense (Next.js requirement for uncached data)
async function ProtectedShellContent({ children }: { children: React.ReactNode }) {
  const session = await requireDashboardSession();

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <ClientAppShell user={session.user}>
        {children}
      </ClientAppShell>
    </div>
  );
}

// Full-screen skeleton shown while session resolves — centered, no layout shift
function ShellSkeleton() {
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );
}

export function ProtectedAppShell({ children }: ProtectedAppShellProps) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <ProtectedShellContent>{children}</ProtectedShellContent>
    </Suspense>
  );
}
