"use server";
import "server-only";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireDashboardSession } from "@/features/auth/server/session";
import { buildRiskAssigneeIdentity, riskMatchesAssignee } from "@/features/risk-items/lib/risk-assignee";
import { getRiskItemById, updateRiskItem } from "@/features/risk-items/server/risk-items-service";
import type { RiskItem, RiskItemStatus } from "@/features/risk-items/types";
import { ROUTES } from "@/shared/config/constants";
import { logErrorTrace } from "@/shared/observability/error-trace";

const RISK_STATUSES = ["open", "in_progress", "done", "dismissed"] as const;

const updateRiskItemSchema = z.object({
  id: z.number().int().positive(),
  risk: z.string().trim().min(3, "Risk must be at least 3 characters.").max(500),
  severity: z.string().trim().max(120),
  mitigation: z.string().trim().max(1000),
  owner: z.string().trim().max(120).nullable(),
  deadlineText: z.string().trim().max(120).nullable(),
  deadlineIso: z.string().trim().max(80).nullable(),
  notes: z.string().trim().max(1000).nullable(),
  status: z.enum(RISK_STATUSES),
});

const updateRiskItemStatusSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(RISK_STATUSES),
});

type RiskItemActionResult =
  | { success: true; riskItem: RiskItem }
  | { success: false; error: string };

function emptyToNull(value: string | null): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed : null;
}

async function assertEditableRiskItem(
  riskId: number
): Promise<{ existingRiskItem: RiskItem } | { error: string }> {
  const session = await requireDashboardSession();
  const existingRiskItem = await getRiskItemById(riskId);

  if (!existingRiskItem) {
    return { error: "Risk item not found." as const };
  }

  const assignee = buildRiskAssigneeIdentity(session.user);
  if (!riskMatchesAssignee(existingRiskItem.owner, assignee)) {
    return { error: "You can only update risk items assigned to you." as const };
  }

  return { existingRiskItem };
}

function revalidateRiskSurfaces() {
  revalidatePath(ROUTES.RISK_ITEMS);
  revalidatePath(ROUTES.DASHBOARD);
  revalidatePath(ROUTES.ONEDRIVE);
}

export async function updateRiskItemAction(input: unknown): Promise<RiskItemActionResult> {
  const parsed = updateRiskItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid risk item update.",
    };
  }

  try {
    const editable = await assertEditableRiskItem(parsed.data.id);
    if ("error" in editable) {
      return { success: false, error: editable.error };
    }

    const updatedRisk = await updateRiskItem(parsed.data.id, {
      risk: parsed.data.risk,
      severity: parsed.data.severity,
      mitigation: parsed.data.mitigation,
      owner: emptyToNull(parsed.data.owner),
      deadlineText: emptyToNull(parsed.data.deadlineText),
      deadlineIso: emptyToNull(parsed.data.deadlineIso),
      notes: emptyToNull(parsed.data.notes),
      status: parsed.data.status as RiskItemStatus,
    });

    if (!updatedRisk) {
      return { success: false, error: "Risk item could not be updated." };
    }

    revalidateRiskSurfaces();
    return { success: true, riskItem: updatedRisk };
  } catch (error) {
    logErrorTrace("updateRiskItemAction failed", error);
    return { success: false, error: "Failed to update risk item." };
  }
}

export async function updateRiskItemStatusAction(input: unknown): Promise<RiskItemActionResult> {
  const parsed = updateRiskItemStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid risk item status.",
    };
  }

  try {
    const editable = await assertEditableRiskItem(parsed.data.id);
    if ("error" in editable) {
      return { success: false, error: editable.error };
    }

    const updatedRisk = await updateRiskItem(parsed.data.id, {
      status: parsed.data.status as RiskItemStatus,
    });

    if (!updatedRisk) {
      return { success: false, error: "Risk item status could not be updated." };
    }

    revalidateRiskSurfaces();
    return { success: true, riskItem: updatedRisk };
  } catch (error) {
    logErrorTrace("updateRiskItemStatusAction failed", error);
    return { success: false, error: "Failed to update risk item status." };
  }
}
