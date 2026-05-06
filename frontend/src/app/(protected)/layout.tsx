import { Suspense } from "react";
import { ProtectedAppShell } from "@/components/layout/ProtectedAppShell";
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
  return <ProtectedAppShell>{children}</ProtectedAppShell>;
}
