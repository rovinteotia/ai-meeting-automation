"use client";

import { useEffect, useState, useRef } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { APP_CONFIG, ROUTES } from "@/shared/config/constants";
import { MicrosoftLogo } from "@/features/auth/components/MicrosoftLogo";
import { useTeamsFramework } from "@/hooks/useTeamsFramework";

interface LoginFormProps {
  callbackUrl: string;
}

const TEAMS_POPUP_WIDTH = 600;
const TEAMS_POPUP_HEIGHT = 700;

export function LoginForm({ callbackUrl }: LoginFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");
  const [isPreparingAuth, setIsPreparingAuth] = useState(true);
  const teamsState = useTeamsFramework();
  const popupRef = useRef<Window | null>(null);
  const popupTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function prepareAuthForm() {
      try {
        const response = await fetch("/api/auth/csrf", {
          credentials: "same-origin",
          cache: "no-store",
        });

        const data = (await response.json()) as { csrfToken?: string };

        if (isMounted) {
          setCsrfToken(data.csrfToken ?? "");
        }
      } catch {
        if (isMounted) {
          setCsrfToken("");
        }
      } finally {
        if (isMounted) {
          setIsPreparingAuth(false);
        }
      }
    }

    void prepareAuthForm();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (popupTimerRef.current) {
        clearInterval(popupTimerRef.current);
      }
      if (popupRef.current && !popupRef.current.closed) {
        popupRef.current.close();
      }
    };
  }, []);

  function buildAuthUrl(): string {
    const rootPath = window.location.origin;
    const teamsCallback = `${rootPath}/auth/teams-callback`;
    const signInUrl = `${rootPath}${ROUTES.AUTH_SIGN_IN}/azure-ad`;
    const params = new URLSearchParams({
      csrfToken,
      callbackUrl: teamsCallback,
    });
    return `${signInUrl}?${params.toString()}`;
  }

  function handleMicrosoftSignIn(e: React.FormEvent) {
    e.preventDefault();
    if (!teamsState.ready) return;
    setIsLoading(true);

    if (teamsState.inTeams) {
      openTeamsPopupAuth();
    } else {
      submitForm();
    }
  }

  function submitForm() {
    const form = document.getElementById("login-form") as HTMLFormElement | null;
    if (form) {
      form.submit();
    }
  }

  function openTeamsPopupAuth() {
    const authUrl = buildAuthUrl();
    const left = Math.max(0, (window.screen.width - TEAMS_POPUP_WIDTH) / 2);
    const top = Math.max(0, (window.screen.height - TEAMS_POPUP_HEIGHT) / 2);

    const popup = window.open(
      authUrl,
      "teams-auth-popup",
      `width=${TEAMS_POPUP_WIDTH},height=${TEAMS_POPUP_HEIGHT},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no`
    );

    if (!popup) {
      setIsLoading(false);
      const authUrlFallback = buildAuthUrl();
      window.location.assign(authUrlFallback);
      return;
    }

    popupRef.current = popup;

    popupTimerRef.current = setInterval(() => {
      if (popup.closed) {
        if (popupTimerRef.current) {
          clearInterval(popupTimerRef.current);
          popupTimerRef.current = null;
        }
        setIsLoading(false);
        window.location.reload();
      }
    }, 500);
  }

  function handleAuthMessage(event: MessageEvent) {
    if (event.data?.type === "teams-auth-success") {
      if (popupTimerRef.current) {
        clearInterval(popupTimerRef.current);
        popupTimerRef.current = null;
      }
      window.location.reload();
    }
  }

  useEffect(() => {
    if (teamsState.inTeams) {
      window.addEventListener("message", handleAuthMessage);
      return () => window.removeEventListener("message", handleAuthMessage);
    }
  }, [teamsState.inTeams]);

  const isButtonDisabled = isLoading || isPreparingAuth || !csrfToken || !teamsState.ready;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,hsl(var(--primary)/0.18),transparent_45%),linear-gradient(180deg,hsl(var(--background)),hsl(var(--muted)/0.45))] px-4 py-10">
      <div className="absolute inset-0 bg-[linear-gradient(hsl(var(--border)/0.35)_1px,transparent_1px),linear-gradient(90deg,hsl(var(--border)/0.35)_1px,transparent_1px)] bg-size-[32px_32px] opacity-30" />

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
                  <MicrosoftLogo className="mr-3 h-5 w-5" />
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
