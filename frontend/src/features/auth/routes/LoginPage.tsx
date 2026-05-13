import { Suspense } from "react";
import { ROUTES } from "@/shared/config/constants";
import { LoginForm } from "@/features/auth/components/LoginForm";
import {
  getAuthSession,
  redirectAuthenticatedUser,
} from "@/features/auth/server/session";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "Login",
  description: "Sign in with your Microsoft account to access your meeting insights dashboard.",
});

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

