import "server-only";

import type { Session } from "next-auth";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/features/auth/server/auth-options";

export type DashboardSession = Session & {
  accessToken: string;
};

export async function requireDashboardSession(): Promise<DashboardSession> {
  const session = await getServerSession(authOptions);

  if (!session?.accessToken || session.error) {
    redirect("/login");
  }

  return session as DashboardSession;
}
