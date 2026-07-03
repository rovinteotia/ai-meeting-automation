import { DM_Sans } from "next/font/google";
import { Toaster } from "@/components/ui";
import { APP_CONFIG } from "@/shared/config/constants";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";
import { TeamsInitializer } from "@/components/layout/TeamsInitializer";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  weight: ["400", "500", "600", "700"],
});

export const metadata = createPageMetadata({
  title: APP_CONFIG.NAME,
  description: APP_CONFIG.DESCRIPTION,
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${dmSans.variable} h-full antialiased font-sans`}
    >
      <head />
      <body className="min-h-full flex flex-col font-sans">
        <TeamsInitializer>{children}</TeamsInitializer>
        <Toaster />
      </body>
    </html>
  );
}
