import { cn } from "@/shared/utils/cn";
import { Loader2 } from "lucide-react";

type CenteredLoadingStateProps = {
  message: string;
  minHeightClassName?: string;
};

export function CenteredLoadingState({
  message,
  minHeightClassName = "min-h-screen",
}: CenteredLoadingStateProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center space-y-4", minHeightClassName)}>
      <Loader2 className="h-10 w-10 animate-spin text-primary" />
      <p className="animate-pulse font-medium text-muted-foreground">{message}</p>
    </div>
  );
}
