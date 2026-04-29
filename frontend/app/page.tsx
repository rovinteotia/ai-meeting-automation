"use client";

import { Button } from "@/components/ui/button";
import { signIn, signOut, useSession } from "next-auth/react";

export default function Home() {
  const { data: session, status } = useSession();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">AI Meeting Automation</h1>
        {status === "loading" ? (
          <p className="text-muted-foreground">Checking authentication...</p>
        ) : session ? (
          <p className="text-muted-foreground text-green-600 dark:text-green-400">
            Welcome back, {session.user?.name}! You are logged in.
          </p>
        ) : (
          <p className="text-muted-foreground">Sign in to view your meetings.</p>
        )}
      </div>

      {session ? (
        <div className="flex gap-4">
          <Button variant="default" onClick={() => window.location.href = '/dashboard'}>
            Go to Dashboard
          </Button>
          <Button variant="outline" onClick={() => signOut()}>
            Sign Out
          </Button>
        </div>
      ) : (
        <Button size="lg" onClick={() => signIn("azure-ad")}>
          Sign In with Microsoft
        </Button>
      )}
    </main>
  );
}
