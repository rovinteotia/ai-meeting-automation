import { DashboardView } from "@/features/dashboard/components/DashboardView";
import { getDashboardPageData } from "@/features/dashboard/server/pages/dashboard.page";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "Dashboard",
  description: "Review your meeting activity, risks, and action items in Workspace.AI.",
});

export default async function DashboardPage() {
  const dashboardData = await getDashboardPageData();

  return <DashboardView {...dashboardData} />;
}
