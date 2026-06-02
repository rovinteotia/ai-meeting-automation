import "server-only";

import { withDashboardSession } from "@/features/auth/server/session";
import { getRiskItemsForOwner } from "@/features/risk-items/server/risk-items-service";

export async function getRiskItemsPageData() {
  return withDashboardSession(async (session) => {
    const userRiskItems = await getRiskItemsForOwner(session.user);
    return { userRiskItems };
  });
}
