import { connection } from "next/server";
import { Sidebar } from "@/components/layout/Sidebar";
import { requireDashboardSession } from "@/features/auth/server/session";

interface ProtectedAppShellProps {
  children: React.ReactNode;
}

export async function ProtectedAppShell({
  children,
}: ProtectedAppShellProps) {
  await connection();
  const session = await requireDashboardSession();

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar user={session.user} />
      <main className="flex-1 overflow-y-auto">
        <div className="container mx-auto max-w-[1400px] px-4 py-6 md:px-8">
          {children}
        </div>
      </main>
    </div>
  );
}
