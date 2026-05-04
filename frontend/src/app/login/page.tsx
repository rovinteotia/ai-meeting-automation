import { Suspense } from "react";
import { ROUTES } from "@/config/constants";
import { LoginForm } from "@/features/auth/components/LoginForm";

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

  return <LoginForm callbackUrl={params.callbackUrl ?? ROUTES.DASHBOARD} />;
}

function LoginFallback() {
  return <LoginForm callbackUrl={ROUTES.DASHBOARD} />;
}
