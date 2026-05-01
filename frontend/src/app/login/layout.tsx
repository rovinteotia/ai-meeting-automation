import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Login | AI Meeting Automation",
  description: "Sign in with your Microsoft account to access the AI Meeting Automation dashboard.",
  openGraph: {
    title: "Login | AI Meeting Automation",
    description: "Securely sign in to your meeting insights dashboard.",
    type: "website",
  },
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
