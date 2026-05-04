import "server-only";

import type { Session } from "next-auth";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { ROUTES } from "@/config/constants";
import { authOptions } from "@/features/auth/server/auth-options";
import { GraphAuthError } from "@/server/integrations/graph";

export type DashboardSession = Session & {
  accessToken: string;
};

export async function requireDashboardSession(): Promise<DashboardSession> {
  const session = await getServerSession(authOptions);

  if (!session?.accessToken || session.error) {
    redirect(ROUTES.LOGIN);
  }

  return session as DashboardSession;
}

export function redirectOnGraphAuthError(error: unknown): void {
  if (error instanceof GraphAuthError) {
    redirect(ROUTES.LOGIN);
  }
}
