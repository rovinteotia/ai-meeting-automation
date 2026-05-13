import { ProtectedAppShell } from "@/components/layout/ProtectedAppShell";
export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ProtectedAppShell>{children}</ProtectedAppShell>;
}
