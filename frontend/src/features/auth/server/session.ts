import "server-only";

import type { Session } from "next-auth";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ROUTES } from "@/shared/config/constants";
import { authOptions } from "@/features/auth/server/auth-options";
import { GraphAuthError } from "@/server/clients/graph-client";

export type DashboardSession = Session & {
  accessToken: string;
};

export const getAuthSession = cache(async (): Promise<Session | null> => {
  return getServerSession(authOptions);
});

export function hasValidAccessToken(
  session: Session | null | undefined
): session is DashboardSession {
  return Boolean(session?.accessToken && !session.error);
}

export async function requireDashboardSession(): Promise<DashboardSession> {
  const session = await getAuthSession();

  if (!hasValidAccessToken(session)) {
    redirect(ROUTES.LOGIN);
  }

  return session;
}

export function redirectAuthenticatedUser(
  session: Session | null | undefined,
  destination = ROUTES.DASHBOARD
): void {
  if (hasValidAccessToken(session)) {
    redirect(destination);
  }
}

export function redirectOnGraphAuthError(error: unknown): void {
  if (error instanceof GraphAuthError) {
    redirect(ROUTES.LOGIN);
  }
}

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

