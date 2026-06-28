import { ProtectedAppShell } from "@/components/layout";

export const maxDuration = 60;

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ProtectedAppShell>{children}</ProtectedAppShell>;
}
