import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";
import { Settings } from "lucide-react";

export const metadata = createPageMetadata({
  title: "Settings",
  description: "Manage your account preferences and workspace configuration.",
});

export default function SettingsPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">Settings</h1>
        <p className="text-lg text-muted-foreground">
          Manage your account preferences and application settings.
        </p>
      </div>

      <Card className="border-dashed">
        <CardHeader className="py-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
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
