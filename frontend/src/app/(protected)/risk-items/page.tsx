import { RiskItemsView } from "@/features/risk-items/components/RiskItemsView";
import { getRiskItemsPageData } from "@/features/risk-items/server/risk-items-page";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "Risk Items",
  description: "Review and manage meeting risk items assigned to you.",
});

export default async function RiskItemsPage() {
  const { userRiskItems } = await getRiskItemsPageData();
  return <RiskItemsView userRiskItems={userRiskItems} />;
}
