import { cn } from "@/shared/utils/cn";
import type { ReactNode } from "react";

type FullscreenMessageProps = {
  title: string;
  description: string;
  icon?: ReactNode;
  actions?: ReactNode;
  minHeightClassName?: string;
};

export function FullscreenMessage({
  title,
  description,
  icon,
  actions,
  minHeightClassName = "min-h-screen",
}: FullscreenMessageProps) {
  return (
    <div className={cn("flex flex-col items-center justify-center p-24 text-center", minHeightClassName)}>
      {icon}
      <h2 className="mb-4 text-4xl font-bold tracking-tight">{title}</h2>
      <p className="mb-8 text-muted-foreground">{description}</p>
      {actions}
    </div>
  );
}
