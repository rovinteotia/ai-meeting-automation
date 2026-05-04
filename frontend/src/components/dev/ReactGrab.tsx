"use client";

import { useEffect } from "react";

export function ReactGrab() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") {
      return;
    }

    void import("react-grab");
  }, []);

  return null;
}
