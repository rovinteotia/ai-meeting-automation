import Link from "next/link";
import { FullscreenMessage } from "@/components/feedback/FullscreenMessage";
import { ROUTES } from "@/config/constants";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <FullscreenMessage
      title="Page Not Found"
      description="The page you are looking for doesn&apos;t exist or has been moved."
      icon={<h2 className="mb-2 text-6xl font-bold tracking-tighter">404</h2>}
      actions={
        <Button asChild size="lg">
          <Link href={ROUTES.DASHBOARD}>Return Home</Link>
        </Button>
      }
    />
  );
}
