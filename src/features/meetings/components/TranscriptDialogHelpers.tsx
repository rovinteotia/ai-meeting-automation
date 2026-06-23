"use client";

import React from "react";
import { ClipboardList } from "lucide-react";

export function InsightSection({
  title,
  icon: Icon = ClipboardList,
  children,
}: {
  title: string;
  icon?: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <h3 className="flex items-center gap-2.5 border-b border-slate-100 pb-2 text-lg font-bold tracking-tight text-slate-900">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50/80 text-blue-600 ring-1 ring-blue-100/50">
          <Icon className="h-4 w-4" />
        </div>
        {title}
      </h3>
      {children}
    </section>
  );
}

export function MetaPill({
  icon,
  label,
}: {
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1">
      {icon}
      {label}
    </span>
  );
}

export function EmptyText({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
      {text}
    </p>
  );
}
