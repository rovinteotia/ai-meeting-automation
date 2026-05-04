import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings } from "lucide-react";

export default function SettingsPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground text-lg">
          Manage your account preferences and application settings.
        </p>
      </div>

      <Card className="border-dashed">
        <CardHeader className="text-center py-12">
          <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Settings className="h-6 w-6 text-primary" />
          </div>
          <CardTitle>Settings Coming Soon</CardTitle>
          <p className="text-muted-foreground">
            We&apos;re building a comprehensive settings panel to give you full control over your meeting insights.
          </p>
        </CardHeader>
        <CardContent className="pb-12" />
      </Card>
    </div>
  );
}
