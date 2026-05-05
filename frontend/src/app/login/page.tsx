import { Suspense } from "react";
import { ROUTES } from "@/config/constants";
import { LoginForm } from "@/features/auth/components/LoginForm";
import {
  getAuthSession,
  redirectAuthenticatedUser,
} from "@/features/auth/server/session";

interface LoginPageProps {
  searchParams: Promise<{ callbackUrl?: string }>;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const session = await getAuthSession();

  redirectAuthenticatedUser(session);

  return <LoginForm callbackUrl={params.callbackUrl ?? ROUTES.DASHBOARD} />;
}

function LoginFallback() {
  return <LoginForm callbackUrl={ROUTES.DASHBOARD} />;
}
