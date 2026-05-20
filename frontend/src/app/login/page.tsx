import { Suspense } from "react";
import { LoginView } from "@/features/auth/components/LoginView";
import {
  getAuthSession,
  redirectAuthenticatedUser,
} from "@/features/auth/server/session";
import { ROUTES } from "@/shared/config/constants";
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
    <Suspense fallback={<LoginView callbackUrl={ROUTES.DASHBOARD} />}>
      <LoginPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginPageContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const session = await getAuthSession();

  redirectAuthenticatedUser(session);

  return <LoginView callbackUrl={params.callbackUrl ?? ROUTES.DASHBOARD} />;
}
