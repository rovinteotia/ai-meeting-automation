import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-24 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">AI Meeting Automation</h1>
        <p className="text-muted-foreground">Sign in to view your meetings.</p>
      </div>
      <Button size="lg">Sign In with Microsoft</Button>
    </main>
  );
}
