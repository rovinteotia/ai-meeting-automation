import "server-only";
import type { Session } from "next-auth";
import { getSupabaseAdmin } from "@/server/clients/supabase-admin";
import {
  buildRiskAssigneeIdentity,
} from "@/features/risk-items/lib/risk-assignee";
import { logErrorTrace } from "@/shared/observability/error-trace";

import type { RiskItem, RawRiskItemRow, RiskItemStatus } from "@/features/risk-items/types";

const ACTIVE_RISK_STATUSES: RiskItemStatus[] = ["open", "in_progress"];

const RISK_SELECT = `
  id,
  risk,
  severity,
  owner,
  mitigation,
  deadline_text,
  deadline_iso,
  notes,
  status,
  updated_at,
  completed_at,
  dismissed_at,
  insight:meeting_transcript_insights (
    subject,
    start_time
  )
`;

function mapRiskRows(data: RawRiskItemRow[]): RiskItem[] {
  return data.map((row) => ({
    id: row.id,
    risk: row.risk,
    severity: row.severity,
    owner: row.owner,
    mitigation: row.mitigation,
    deadlineText: row.deadline_text,
    deadlineIso: row.deadline_iso,
    notes: row.notes,
    status: row.status ?? "open",
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
    dismissedAt: row.dismissed_at,
    meetingSubject: row.insight?.subject ?? "Unknown Meeting",
    meetingDate: row.insight?.start_time ?? "",
  }));
}

export function isActiveRiskStatus(status: RiskItemStatus): boolean {
  return ACTIVE_RISK_STATUSES.includes(status);
}

export async function getRiskItems(): Promise<RiskItem[]> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("meeting_risk_analysis")
    .select(RISK_SELECT)
    .order("id", { ascending: false });

  if (error) {
    logErrorTrace("Failed to fetch risk items", error);
    return [];
  }

  if (!data) return [];

  return mapRiskRows(data as unknown as RawRiskItemRow[]);
}

export async function getRiskItemsForOwner(
  user: Session["user"] | null | undefined
): Promise<RiskItem[]> {
  const assignee = buildRiskAssigneeIdentity(user);

  if (assignee.aliases.length === 0) {
    return [];
  }

  try {
    const supabase = getSupabaseAdmin();
    const orCondition = assignee.aliases
      .map((alias) => `owner.ilike."${alias}"`)
      .join(",");

    const { data, error } = await supabase
      .from("meeting_risk_analysis")
      .select(RISK_SELECT)
      .or(orCondition)
      .order("id", { ascending: false });

    if (error) {
      logErrorTrace("Failed to fetch risk items for assignee from database", error);
      return [];
    }

    if (!data) return [];

    return mapRiskRows(data as unknown as RawRiskItemRow[]);
  } catch (error) {
    logErrorTrace("Failed to fetch risk items for assignee", error, {
      displayName: assignee.displayName,
      email: assignee.email,
    });
    return [];
  }
}

export async function getActiveRiskItemsForOwner(
  user: Session["user"] | null | undefined
): Promise<RiskItem[]> {
  const risks = await getRiskItemsForOwner(user);
  return risks.filter((risk) => isActiveRiskStatus(risk.status));
}

export async function getRiskItemById(riskId: number): Promise<RiskItem | null> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("meeting_risk_analysis")
    .select(RISK_SELECT)
    .eq("id", riskId)
    .maybeSingle();

  if (error) {
    logErrorTrace("Failed to fetch risk item by id", error, { riskId });
    return null;
  }

  if (!data) {
    return null;
  }

  return mapRiskRows([data as unknown as RawRiskItemRow])[0] ?? null;
}

export async function updateRiskItem(
  riskId: number,
  input: {
    risk?: string;
    severity?: string;
    owner?: string | null;
    mitigation?: string;
    deadlineText?: string | null;
    deadlineIso?: string | null;
    notes?: string | null;
    status?: RiskItemStatus;
  }
): Promise<RiskItem | null> {
  const supabase = getSupabaseAdmin();
  const statusPatch =
    input.status === "done"
      ? { completed_at: new Date().toISOString(), dismissed_at: null }
      : input.status === "dismissed"
        ? { dismissed_at: new Date().toISOString(), completed_at: null }
        : input.status
          ? { completed_at: null, dismissed_at: null }
          : {};

  const { data, error } = await supabase
    .from("meeting_risk_analysis")
    .update({
      ...(input.risk !== undefined ? { risk: input.risk } : {}),
      ...(input.severity !== undefined ? { severity: input.severity } : {}),
      ...(input.owner !== undefined ? { owner: input.owner } : {}),
      ...(input.mitigation !== undefined ? { mitigation: input.mitigation } : {}),
      ...(input.deadlineText !== undefined ? { deadline_text: input.deadlineText } : {}),
      ...(input.deadlineIso !== undefined ? { deadline_iso: input.deadlineIso } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...statusPatch,
    })
    .eq("id", riskId)
    .select(RISK_SELECT)
    .maybeSingle();

  if (error) {
    logErrorTrace("Failed to update risk item", error, { riskId });
    throw error;
  }

  return data ? mapRiskRows([data as unknown as RawRiskItemRow])[0] ?? null : null;
}
