import { Sidebar } from "@/components/layout/Sidebar";
import { Suspense } from "react";
import { requireDashboardSession } from "@/features/auth/server/dashboard-auth";
import Loading from "./loading";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <ProtectedDashboardShell>{children}</ProtectedDashboardShell>
    </Suspense>
  );
}

async function ProtectedDashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireDashboardSession();

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar user={session.user} />
      <main className="flex-1 overflow-y-auto">
        <div className="container mx-auto py-6 px-4 md:px-8 max-w-[1400px]">
          {children}
        </div>
      </main>
    </div>
  );
}
