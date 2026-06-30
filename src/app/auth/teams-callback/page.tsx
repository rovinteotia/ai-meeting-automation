"use client";

import { useEffect, useRef } from "react";
import { CheckCircle2 } from "lucide-react";
import { app, authentication } from "@microsoft/teams-js";

export default function TeamsAuthCallbackPage() {
  const sentRef = useRef(false);

  useEffect(() => {
    if (sentRef.current) return;
    sentRef.current = true;

    app.initialize().then(() => {
      authentication.notifySuccess();
    }).catch(() => {
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage({ type: "teams-auth-success" }, window.location.origin);
      }
    });

    const closeTimer = setTimeout(() => {
      window.close();
    }, 500);

    return () => clearTimeout(closeTimer);
  }, []);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8">
      <CheckCircle2 className="h-12 w-12 text-emerald-500" />
      <p className="text-lg font-medium">Authentication successful!</p>
      <p className="text-sm text-muted-foreground">This window will close automatically.</p>
    </div>
  );
}
