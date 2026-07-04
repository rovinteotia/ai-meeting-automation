"use client";

import Image from "next/image";
import { Loader2 } from "lucide-react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { APP_CONFIG, ROUTES } from "@/shared/config/constants";
import { useTeamsLogin } from "@/features/auth/hooks/useTeamsLogin";

interface LoginFormProps {
  callbackUrl: string;
}

export function LoginForm({ callbackUrl }: LoginFormProps) {
  const {
    isLoading,
    isPreparingAuth,
    csrfToken,
    teamsState,
    handleMicrosoftSignIn
  } = useTeamsLogin(callbackUrl);

  const isButtonDisabled = isLoading || isPreparingAuth || !csrfToken || !teamsState.ready;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,hsl(var(--primary)/0.18),transparent_45%),linear-gradient(180deg,hsl(var(--background)),hsl(var(--muted)/0.45))] px-4 py-10">
      <div className="absolute inset-0 bg-[linear-gradient(hsl(var(--border)/0.35)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--border)/0.35)_1px,transparent_1px)] bg-size-[32px_32px] opacity-30" />

      <Card className="relative z-10 w-full max-w-md border-border/60 bg-background/90 shadow-2xl backdrop-blur">
        <CardHeader className="space-y-5 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center">
            <Image src="/logo.png" alt="Workspace.AI Logo" width={80} height={80} className="object-contain" priority />
          </div>
          <div className="space-y-1.5">
            <CardTitle className="text-3xl font-bold tracking-tight">{APP_CONFIG.NAME}</CardTitle>
            <h2 className="text-lg font-semibold tracking-tight text-foreground/90">
              Your AI-powered workspace companion
            </h2>
          </div>
        </CardHeader>

        <CardContent>
          <form
            id="login-form"
            action={`${ROUTES.AUTH_SIGN_IN}/azure-ad`}
            method="post"
            onSubmit={handleMicrosoftSignIn}
          >
            <input type="hidden" name="csrfToken" value={csrfToken} />
            <input type="hidden" name="callbackUrl" value={callbackUrl} />

            <Button className="h-12 w-full text-base font-medium" type="submit" disabled={isButtonDisabled}>
              {isLoading || isPreparingAuth ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  {isPreparingAuth ? "Preparing sign-in..." : "Redirecting..."}
                </>
              ) : (
                <>
                  Continue with Microsoft
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
