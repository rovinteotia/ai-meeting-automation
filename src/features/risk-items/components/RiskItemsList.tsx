"use client";

import React, { useMemo, useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import { Calendar, CheckCircle2, Circle, Edit2, AlertTriangle, PauseCircle, XCircle } from "lucide-react";
import { format } from "date-fns";
import { updateRiskItemAction, updateRiskItemStatusAction } from "@/features/risk-items/actions/risk-items.action";
import type { RiskItem, RiskItemStatus } from "@/features/risk-items/types";
import { cn } from "@/shared/utils/cn";

interface RiskItemsListProps {
  initialRiskItems: RiskItem[];
}

export function RiskItemsList({ initialRiskItems }: RiskItemsListProps) {
  const [risks, setRisks] = useState(initialRiskItems);
  const counts = useMemo(() => getStatusCounts(risks), [risks]);

  function replaceRisk(updatedRisk: RiskItem) {
    setRisks((current) =>
      current.map((risk) => (risk.id === updatedRisk.id ? updatedRisk : risk))
    );
  }

  return (
    <div className="space-y-6">
      {risks.length > 0 ? (
        <>
        <div className="grid gap-3 md:grid-cols-4">
          {RISK_STATUS_OPTIONS.map((option) => (
            <div
              key={option.value}
              className="rounded-lg border border-border bg-background px-4 py-3"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-muted-foreground">{option.label}</span>
                {option.icon}
              </div>
              <p className="mt-2 text-2xl font-semibold text-foreground">
                {counts[option.value]}
              </p>
            </div>
          ))}
        </div>
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div className="hidden grid-cols-[minmax(250px,1fr)_160px_140px_140px_130px_130px_56px] gap-4 border-b border-border bg-muted/30 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground md:grid">
            <span>Risk Item</span>
            <span>Meeting</span>
            <span>Owner</span>
            <span>Status</span>
            <span>Meeting date</span>
            <span>Deadline</span>
            <span className="sr-only">Actions</span>
          </div>
          <div className="divide-y divide-border">
            {risks.map((risk) => (
              <RiskRow key={risk.id} risk={risk} onRiskChange={replaceRisk} />
            ))}
          </div>
        </div>
        </>
      ) : (
        <div className="rounded-lg border border-dashed border-border bg-muted/10">
          <EmptyState />
        </div>
      )}
    </div>
  );
}

function RiskRow({
  risk,
  onRiskChange,
}: {
  risk: RiskItem;
  onRiskChange: (risk: RiskItem) => void;
}) {
  const meetingDate = formatDate(risk.meetingDate, "MMM d, yyyy");
  const meetingDateTitle = formatDate(risk.meetingDate, "PPPP");
  const deadline = getDeadlineLabel(risk);
  const hasDeadline = Boolean(risk.deadlineText || risk.deadlineIso);

  return (
    <article className="grid gap-4 px-5 py-4 transition-colors hover:bg-muted/20 md:grid-cols-[minmax(250px,1fr)_160px_140px_140px_130px_130px_56px] md:items-center">
      <div className="min-w-0 space-y-1.5">
        <h2 className="text-sm font-semibold leading-6 text-foreground md:text-base">
          {risk.risk}
        </h2>
        <div className="flex flex-col gap-1">
          <span className={cn(
            "w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
            risk.severity.toLowerCase() === "high" ? "bg-red-100 text-red-700" :
            risk.severity.toLowerCase() === "medium" ? "bg-amber-100 text-amber-700" :
            "bg-blue-100 text-blue-700"
          )}>
            {risk.severity}
          </span>
          <p className="line-clamp-2 text-sm leading-5 text-muted-foreground">
            {risk.notes || risk.mitigation}
          </p>
        </div>
      </div>

      <div className="min-w-0">
        <span className="mb-1 block text-xs font-medium uppercase text-muted-foreground md:hidden">
          Meeting
        </span>
        <Badge
          variant="secondary"
          className="max-w-full justify-start truncate bg-secondary/50 px-2 font-semibold uppercase"
          title={risk.meetingSubject}
        >
          <span className="truncate">{risk.meetingSubject}</span>
        </Badge>
      </div>

      <MetaCell label="Owner">
        <span className="truncate block max-w-full" title={risk.owner ?? "Unassigned"}>
          {risk.owner ?? "Unassigned"}
        </span>
      </MetaCell>

      <MetaCell label="Status">
        <RiskStatusSelect risk={risk} onRiskChange={onRiskChange} />
      </MetaCell>

      <MetaCell label="Meeting date">
        {meetingDate ? (
          <span
            className="inline-flex items-center gap-1.5"
            title={meetingDateTitle ?? undefined}
          >
            <Calendar className="h-3.5 w-3.5 text-muted-foreground/70" />
            {meetingDate}
          </span>
        ) : (
          <span className="text-muted-foreground/70">Unknown</span>
        )}
      </MetaCell>

      <MetaCell label="Deadline">
        <span
          className={
            hasDeadline
              ? "inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700"
              : "inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/30 px-2.5 py-1 text-xs font-medium text-muted-foreground"
          }
        >
          <Calendar className="h-3.5 w-3.5" />
          {deadline}
        </span>
      </MetaCell>

      <div className="flex justify-end">
        <RiskEditDialog risk={risk} onRiskChange={onRiskChange} />
      </div>
    </article>
  );
}

function RiskStatusSelect({
  risk,
  onRiskChange,
}: {
  risk: RiskItem;
  onRiskChange: (risk: RiskItem) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function updateStatus(status: RiskItemStatus) {
    setError(null);
    startTransition(async () => {
      const result = await updateRiskItemStatusAction({ id: risk.id, status });
      if (result.success) {
        onRiskChange(result.riskItem);
        return;
      }

      setError(result.error);
    });
  }

  return (
    <div className="space-y-1">
      <Select value={risk.status} onValueChange={(value) => updateStatus(value as RiskItemStatus)}>
        <SelectTrigger
          size="sm"
          className={cn("w-[140px]", isPending && "opacity-70")}
          disabled={isPending}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {RISK_STATUS_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              <span className="inline-flex items-center gap-2">
                {option.icon}
                {option.label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

function RiskEditDialog({
  risk,
  onRiskChange,
}: {
  risk: RiskItem;
  onRiskChange: (risk: RiskItem) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => createRiskDraft(risk));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function resetDraft(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setDraft(createRiskDraft(risk));
      setError(null);
    }
  }

  function saveRisk() {
    setError(null);
    startTransition(async () => {
      const result = await updateRiskItemAction({
        id: risk.id,
        ...draft,
      });

      if (result.success) {
        onRiskChange(result.riskItem);
        setOpen(false);
        return;
      }

      setError(result.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={resetDraft}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Edit ${risk.risk}`}>
          <Edit2 className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit risk item</DialogTitle>
          <DialogDescription>
            Update the extracted risk item without changing the source meeting insight.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <label className="grid gap-1.5 text-sm font-medium">
            Risk Description
            <textarea
              value={draft.risk}
              onChange={(event) => setDraft((current) => ({ ...current, risk: event.target.value }))}
              className="min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>

          <label className="grid gap-1.5 text-sm font-medium">
            Mitigation Plan
            <textarea
              value={draft.mitigation}
              onChange={(event) => setDraft((current) => ({ ...current, mitigation: event.target.value }))}
              className="min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>

          <div className="grid gap-4 md:grid-cols-3">
            <label className="grid gap-1.5 text-sm font-medium">
              Owner
              <Input
                value={draft.owner ?? ""}
                onChange={(event) => setDraft((current) => ({ ...current, owner: event.target.value }))}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Severity
              <Input
                value={draft.severity ?? ""}
                onChange={(event) => setDraft((current) => ({ ...current, severity: event.target.value }))}
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Status
              <Select
                value={draft.status}
                onValueChange={(value) =>
                  setDraft((current) => ({ ...current, status: value as RiskItemStatus }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RISK_STATUS_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium">
              Deadline text
              <Input
                value={draft.deadlineText ?? ""}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, deadlineText: event.target.value }))
                }
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Deadline ISO
              <Input
                value={draft.deadlineIso ?? ""}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, deadlineIso: event.target.value }))
                }
              />
            </label>
          </div>

          <label className="grid gap-1.5 text-sm font-medium">
            Notes
            <textarea
              value={draft.notes ?? ""}
              onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
              className="min-h-16 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>

          {error ? <p className="text-sm text-red-600">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button onClick={saveRisk} disabled={isPending}>
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function MetaCell({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <div className="text-sm text-foreground">
      <span className="mb-1 block text-xs font-medium uppercase text-muted-foreground md:hidden">
        {label}
      </span>
      {children}
    </div>
  );
}

function getDeadlineLabel(risk: RiskItem) {
  if (risk.deadlineText) return risk.deadlineText;
  if (risk.deadlineIso) return formatDate(risk.deadlineIso, "MMM d, yyyy") ?? "Invalid date";

  return "None identified";
}

function createRiskDraft(risk: RiskItem) {
  return {
    risk: risk.risk,
    severity: risk.severity,
    mitigation: risk.mitigation,
    owner: risk.owner,
    deadlineText: risk.deadlineText,
    deadlineIso: risk.deadlineIso,
    notes: risk.notes,
    status: risk.status,
  };
}

const RISK_STATUS_OPTIONS: Array<{
  value: RiskItemStatus;
  label: string;
  icon: React.ReactNode;
}> = [
  { value: "open", label: "Open", icon: <Circle className="h-3.5 w-3.5 text-blue-600" /> },
  {
    value: "in_progress",
    label: "In progress",
    icon: <PauseCircle className="h-3.5 w-3.5 text-amber-600" />,
  },
  { value: "done", label: "Done", icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> },
  { value: "dismissed", label: "Dismissed", icon: <XCircle className="h-3.5 w-3.5 text-slate-500" /> },
];

function getStatusCounts(risks: RiskItem[]): Record<RiskItemStatus, number> {
  return risks.reduce<Record<RiskItemStatus, number>>(
    (counts, risk) => {
      counts[risk.status] += 1;
      return counts;
    },
    { open: 0, in_progress: 0, done: 0, dismissed: 0 }
  );
}

function formatDate(value: string | null | undefined, pattern: string) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return format(date, pattern);
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <div className="rounded-full bg-muted/30 p-3">
        <AlertTriangle className="h-6 w-6 text-muted-foreground/50" />
      </div>
      <div>
        <p className="text-lg font-medium text-muted-foreground">
          No risk items identified yet.
        </p>
        <p className="mt-1 text-sm text-muted-foreground/60">
          Risks will appear here once they are identified in your meetings.
        </p>
      </div>
    </div>
  );
}
