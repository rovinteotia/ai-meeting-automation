import * as React from "react";

interface EmptyColumnStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
}

export function EmptyColumnState({ icon, title, description }: EmptyColumnStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 p-4 text-sm text-muted-foreground">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-background text-foreground">
        {icon}
      </div>
      <p className="font-medium text-foreground">{title}</p>
      <p className="mt-1 leading-6">{description}</p>
    </div>
  );
}
