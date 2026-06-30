"use client";

import { useEffect, useState, useRef } from "react";
import { app } from "@microsoft/teams-js";

export type TeamsContextState =
  | { inTeams: false; context: null; ready: false }
  | { inTeams: true; context: app.Context; ready: true }
  | { inTeams: false; context: null; ready: true };

export function useTeamsFramework(): TeamsContextState {
  const [state, setState] = useState<TeamsContextState>({
    inTeams: false,
    context: null,
    ready: false,
  });
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    let cancelled = false;

    async function init() {
      try {
        await app.initialize();
        if (cancelled) return;
        const context = await app.getContext();
        if (cancelled) return;
        setState({ inTeams: true, context: context as unknown as app.Context, ready: true });
      } catch {
        if (cancelled) return;
        setState({ inTeams: false, context: null, ready: true });
      }
    }

    void init();

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
