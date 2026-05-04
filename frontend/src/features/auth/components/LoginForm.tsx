"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_CONFIG } from "@/config/constants";
import { MicrosoftLogo } from "@/features/auth/components/MicrosoftLogo";

interface LoginFormProps {
  callbackUrl: string;
}

export function LoginForm({ callbackUrl }: LoginFormProps) {
  const [isLoading, setIsLoading] = useState(false);

  async function handleMicrosoftSignIn() {
    setIsLoading(true);
    await signIn("azure-ad", { callbackUrl });
    setIsLoading(false);
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,_hsl(var(--primary)/0.18),_transparent_45%),linear-gradient(180deg,hsl(var(--background)),hsl(var(--muted)/0.45))] px-4 py-10">
      <div className="absolute inset-0 bg-[linear-gradient(hsl(var(--border)/0.35)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--border)/0.35)_1px,transparent_1px)] bg-[size:32px_32px] opacity-30" />

      <Card className="relative z-10 w-full max-w-md border-border/60 bg-background/90 shadow-2xl backdrop-blur">
        <CardHeader className="space-y-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
            <Sparkles className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <CardTitle className="text-3xl font-bold tracking-tight">{APP_CONFIG.NAME}</CardTitle>
            <CardDescription className="text-sm leading-6">
              Sign in with Microsoft to access your meeting insights, transcript summaries, and project signals.
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <Button className="h-12 w-full text-base font-medium" onClick={handleMicrosoftSignIn} disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Redirecting...
              </>
            ) : (
              <>
                <MicrosoftLogo className="mr-3 h-5 w-5" />
                Continue with Microsoft
              </>
            )}
          </Button>

          <p className="text-center text-xs leading-5 text-muted-foreground">
            Your Microsoft account is used only to read the meetings, chats, and transcript data needed for this workspace.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
