"use client";

import React from "react";
import { ClipboardList } from "lucide-react";
import { Separator } from "@/components/ui";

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
      <div>
        <h2 className="flex items-center gap-3 text-xl font-bold tracking-tight text-slate-900">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
            <Icon className="h-5 w-5" />
          </div>
          {title}
        </h2>
        <Separator className="mt-3" />
      </div>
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
