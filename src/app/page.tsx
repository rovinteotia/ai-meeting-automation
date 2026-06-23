import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ROUTES } from "@/shared/config/constants";
import {
  getAuthSession,
  hasValidAccessToken,
} from "@/features/auth/server/session";

export default function RootPage() {
  return (
    <Suspense fallback={null}>
      <RootRedirect />
    </Suspense>
  );
}

async function RootRedirect() {
  await connection();
  const session = await getAuthSession();

  if (hasValidAccessToken(session)) {
    redirect(ROUTES.DASHBOARD);
  }

  redirect(ROUTES.LOGIN);

  return null;
}

