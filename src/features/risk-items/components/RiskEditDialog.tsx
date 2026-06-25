"use client";

import { useState, useTransition } from "react";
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
import { Edit2 } from "lucide-react";
import { updateRiskItemAction } from "@/features/risk-items/actions/risk-items.action";
import type { RiskItem, RiskItemStatus } from "@/features/risk-items/types";
import { RISK_STATUS_OPTIONS, createRiskDraft } from "@/features/risk-items/lib/risk-items-utils";

interface RiskEditDialogProps {
  risk: RiskItem;
  onRiskChange: (risk: RiskItem) => void;
}

export function RiskEditDialog({ risk, onRiskChange }: RiskEditDialogProps) {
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
      const result = await updateRiskItemAction({ id: risk.id, ...draft });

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
