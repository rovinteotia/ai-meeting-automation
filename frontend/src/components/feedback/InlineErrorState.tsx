import type { ReactNode } from "react";

type InlineErrorStateProps = {
  title: string;
  description: string;
  icon: ReactNode;
  actions?: ReactNode;
};

export function InlineErrorState({
  title,
  description,
  icon,
  actions,
}: InlineErrorStateProps) {
  return (
    <div className="animate-in fade-in zoom-in duration-300 flex min-h-[400px] w-full flex-col items-center justify-center rounded-lg border border-dashed p-8 text-center">
      {icon}
      <h2 className="mt-6 text-2xl font-bold tracking-tight">{title}</h2>
      <p className="mt-2 max-w-md text-muted-foreground">{description}</p>
      {actions ? <div className="mt-8 flex gap-4">{actions}</div> : null}
    </div>
  );
}
