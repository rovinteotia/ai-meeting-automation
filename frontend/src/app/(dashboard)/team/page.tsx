import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users } from "lucide-react";

export default function TeamPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">Team Overview</h1>
        <p className="text-muted-foreground text-lg">
          Manage your team members and their meeting insights.
        </p>
      </div>

      <Card className="border-dashed">
        <CardHeader className="text-center py-12">
          <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Users className="h-6 w-6 text-primary" />
          </div>
          <CardTitle>Team Management Coming Soon</CardTitle>
          <p className="text-muted-foreground">
            We&apos;re working on features to help you collaborate and share insights with your entire team.
          </p>
        </CardHeader>
        <CardContent className="pb-12" />
      </Card>
    </div>
  );
}
