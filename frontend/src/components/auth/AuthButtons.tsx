"use client";

import { Button } from "@/components/ui/button";
import { signIn, signOut } from "next-auth/react";

export function SignInButton() {
  return (
    <Button size="lg" onClick={() => signIn("azure-ad")}>
      Sign In with Microsoft
    </Button>
  );
}

export function SignOutButton() {
  return (
    <Button variant="outline" onClick={() => signOut()}>
      Sign Out
    </Button>
  );
}
