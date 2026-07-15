import "server-only";

import connectToDatabase from "@/lib/mongodb/mongoose";
import RiskItemModel from "@/server/models/RiskItem";
import InsightModel from "@/server/models/MeetingTranscriptInsight";
import { logErrorTrace } from "@/shared/observability/error-trace";

import type { RiskItem, RawRiskItemRow, RiskItemStatus } from "@/features/risk-items/types";

const ACTIVE_RISK_STATUSES: RiskItemStatus[] = ["open", "in_progress"];

function mapRiskRows(data: any[]): RiskItem[] {
  return data.map((row) => ({
    id: row.id,
    risk: row.risk,
    severity: row.severity,
    owner: row.owner,
    mitigation: row.mitigation,
    deadlineText: row.deadline_text,
    deadlineIso: row.deadline_iso,
    notes: row.notes,
    status: (row.status as RiskItemStatus) ?? "open",
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : null,
    dismissedAt: row.dismissed_at ? new Date(row.dismissed_at).toISOString() : null,
    meetingSubject: row.insight?.subject ?? "Unknown Meeting",
    meetingDate: row.insight?.start_time ? new Date(row.insight.start_time).toISOString() : "",
  }));
}

export function isActiveRiskStatus(status: RiskItemStatus): boolean {
  return ACTIVE_RISK_STATUSES.includes(status);
}

export async function getRiskItems(userEmail: string): Promise<RiskItem[]> {
  try {
    await connectToDatabase();
    
    // Find matching insights for the user
    const insights = await InsightModel.find({ user_email: userEmail }).select('id subject start_time').lean();
    const insightMap = new Map();
    insights.forEach(i => insightMap.set(i.id, i));
    const insightIds = insights.map((i: any) => i.id);

    // Fetch risk items belonging to those insights
    const riskItems = await RiskItemModel.find({ insight: { $in: insightIds } })
      .sort({ id: -1 })
      .lean();

    const data = riskItems.map((riskItem: any) => {
      riskItem.insight = insightMap.get(riskItem.insight);
      return riskItem;
    });

    return mapRiskRows(data);
  } catch (error) {
    logErrorTrace("Failed to fetch risk items", error);
    return [];
  }
}

export async function getRiskItemById(riskId: number, userEmail?: string): Promise<RiskItem | null> {
  try {
    await connectToDatabase();
    
    const riskItem: any = await RiskItemModel.findOne({ id: riskId }).lean();
    if (!riskItem) return null;

    const insight: any = await InsightModel.findOne({ id: riskItem.insight }).select('id subject start_time user_email').lean();
    if (!insight) return null;

    if (userEmail && insight.user_email !== userEmail) {
      return null;
    }

    riskItem.insight = insight;
    return mapRiskRows([riskItem])[0] ?? null;
  } catch (error) {
    logErrorTrace("Failed to fetch risk item by id", error, { riskId });
    return null;
  }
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
  try {
    await connectToDatabase();

    const statusPatch: any =
      input.status === "done"
        ? { completed_at: new Date(), dismissed_at: null }
        : input.status === "dismissed"
          ? { dismissed_at: new Date(), completed_at: null }
          : input.status
            ? { completed_at: null, dismissed_at: null }
            : {};

    const updatePayload = {
      ...(input.risk !== undefined ? { risk: input.risk } : {}),
      ...(input.severity !== undefined ? { severity: input.severity } : {}),
      ...(input.owner !== undefined ? { owner: input.owner } : {}),
      ...(input.mitigation !== undefined ? { mitigation: input.mitigation } : {}),
      ...(input.deadlineText !== undefined ? { deadline_text: input.deadlineText } : {}),
      ...(input.deadlineIso !== undefined ? { deadline_iso: input.deadlineIso } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...statusPatch,
    };

    const riskItem: any = await RiskItemModel.findOneAndUpdate(
      { id: riskId },
      { $set: updatePayload },
      { returnDocument: 'after' }
    ).lean();

    if (!riskItem) return null;

    const insight: any = await InsightModel.findOne({ id: riskItem.insight }).select('subject start_time').lean();
    riskItem.insight = insight;

    return mapRiskRows([riskItem])[0] ?? null;
  } catch (error) {
    logErrorTrace("Failed to update risk item", error, { riskId });
    throw error;
  }
}
