import type { ReactNode } from "react";

export function ProjectListSection({
  title,
  values,
}: {
  title: string;
  values: string[];
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="space-y-2">
        {values.map((value) => (
          <li
            key={value}
            className="rounded-[16px] border border-border/70 bg-background px-4 py-3 text-sm leading-6 text-muted-foreground"
          >
            {value}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PillList({ values }: { values: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {values.map((item) => (
        <li
          key={item}
          className="rounded-full border border-border/70 bg-background px-3 py-1 text-xs leading-5 text-muted-foreground"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

export function InfoBlock({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div className="font-medium">{label}</div>
      <div className="text-muted-foreground">{children}</div>
    </section>
  );
}
