import { useEffect, useState, useRef, useCallback } from "react";
import { useTeamsFramework } from "@/hooks/useTeamsFramework";
import { authentication } from "@microsoft/teams-js";
import { ROUTES } from "@/shared/config/constants";

const TEAMS_POPUP_WIDTH = 600;
const TEAMS_POPUP_HEIGHT = 700;

export function useTeamsLogin() {
  const [isLoading, setIsLoading] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");
  const [isPreparingAuth, setIsPreparingAuth] = useState(true);
  const teamsState = useTeamsFramework();
  const popupRef = useRef<Window | null>(null);
  const popupTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hasAutoLogged = useRef(false);

  useEffect(() => {
    let isMounted = true;
    async function prepareAuthForm() {
      try {
        const response = await fetch("/api/auth/csrf", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await response.json()) as { csrfToken?: string };
        if (isMounted) setCsrfToken(data.csrfToken ?? "");
      } catch {
        if (isMounted) setCsrfToken("");
      } finally {
        if (isMounted) setIsPreparingAuth(false);
      }
    }
    void prepareAuthForm();
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    return () => {
      if (popupTimerRef.current) clearInterval(popupTimerRef.current);
      if (popupRef.current && !popupRef.current.closed) popupRef.current.close();
    };
  }, []);

  const buildAuthUrl = useCallback((): string => {
    const rootPath = window.location.origin;
    const teamsCallback = `${rootPath}/auth/teams-callback`;
    const signInUrl = `${rootPath}${ROUTES.AUTH_SIGN_IN}/azure-ad`;
    const params = new URLSearchParams({ csrfToken, callbackUrl: teamsCallback });
    return `${signInUrl}?${params.toString()}`;
  }, [csrfToken]);

  const openTeamsPopupAuth = useCallback(() => {
    const authUrl = buildAuthUrl();

    if (teamsState.inTeams) {
      authentication
        .authenticate({
          url: authUrl,
          width: TEAMS_POPUP_WIDTH,
          height: TEAMS_POPUP_HEIGHT,
        })
        .then(() => { window.location.reload(); })
        .catch((error) => {
          console.error("Teams auth failed", error);
          setIsLoading(false);
        });
      return;
    }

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
  }, [buildAuthUrl, teamsState.inTeams]);

  // Auto trigger login when ready
  useEffect(() => {
    const isAuthenticationFrame = teamsState.context?.page?.frameContext === "authentication";

    if (
      teamsState.ready &&
      teamsState.inTeams &&
      !isLoading &&
      !isPreparingAuth &&
      csrfToken &&
      !hasAutoLogged.current
    ) {
      hasAutoLogged.current = true;
      setIsLoading(true);
      
      if (isAuthenticationFrame) {
        // We are inside the popup! Auto-submit the NextAuth form to initiate Azure AD login.
        const form = document.getElementById("login-form") as HTMLFormElement | null;
        if (form) {
          form.submit();
        } else {
          setTimeout(() => setIsLoading(false), 0);
        }
      } else {
        // We are in the main tab. Open the auth popup.
        setTimeout(() => openTeamsPopupAuth(), 0);
      }
    }
  }, [teamsState.ready, teamsState.inTeams, teamsState.context?.page?.frameContext, isLoading, isPreparingAuth, csrfToken, openTeamsPopupAuth]);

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

  function handleMicrosoftSignIn(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!teamsState.ready) return;
    setIsLoading(true);

    if (teamsState.inTeams) {
      openTeamsPopupAuth();
    } else {
      const form = document.getElementById("login-form") as HTMLFormElement | null;
      if (form) form.submit();
    }
  }

  return {
    isLoading,
    isPreparingAuth,
    csrfToken,
    teamsState,
    handleMicrosoftSignIn
  };
}
