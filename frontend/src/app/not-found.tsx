import Link from "next/link";
import { ROUTES } from "@/config/constants";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-24 text-center">
      <h2 className="text-6xl font-bold tracking-tighter mb-4">404</h2>
      <h3 className="text-2xl font-semibold mb-2">Page Not Found</h3>
      <p className="text-muted-foreground mb-8">
        The page you are looking for doesn&apos;t exist or has been moved.
      </p>
      <Button asChild size="lg">
        <Link href={ROUTES.DASHBOARD}>Return Home</Link>
      </Button>
    </div>
  );
}
