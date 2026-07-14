import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import { getRiskItems } from "@/features/risk-items/server/risk-items-service";

export async function getRiskItemsPageData() {
  return withDashboardSession(async (session) => {
    const userEmail = session.user?.email ?? "";
    const userRiskItems = await getRiskItems(userEmail);
    return { userRiskItems };
  });
}
