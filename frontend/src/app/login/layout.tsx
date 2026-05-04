import type { Metadata } from "next";
import { APP_CONFIG } from "@/config/constants";

export const metadata: Metadata = {
  title: `Login | ${APP_CONFIG.NAME}`,
  description: `Sign in with your Microsoft account to access the ${APP_CONFIG.NAME} dashboard.`,
  openGraph: {
    title: `Login | ${APP_CONFIG.NAME}`,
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
