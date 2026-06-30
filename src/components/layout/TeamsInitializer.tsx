"use client";

import { useEffect, useRef } from "react";
import { app } from "@microsoft/teams-js";

export function TeamsInitializer({ children }: { children: React.ReactNode }) {
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    app.initialize().catch(() => {});
  }, []);

  return <>{children}</>;
}
