import "server-only";

import type { DashboardSession } from "@/features/auth/server/session";
import {
  redirectOnGraphAuthError,
  requireDashboardSession,
} from "@/features/auth/server/session";

export async function withDashboardSession<T>(
  query: (session: DashboardSession) => Promise<T>
): Promise<T> {
  const session = await requireDashboardSession();

  try {
    return await query(session);
  } catch (error) {
    redirectOnGraphAuthError(error);
    throw error;
  }
}
