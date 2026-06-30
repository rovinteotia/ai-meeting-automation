import type { Session } from "next-auth";
import type { RiskItem } from "@/features/risk-items/types";
import {
  buildAssigneeIdentity,
  ownerMatchesAssignee,
  type AssigneeIdentity,
} from "@/shared/utils/assignee-utils";

export type RiskAssigneeIdentity = AssigneeIdentity;

export function buildRiskAssigneeIdentity(
  user: Session["user"] | null | undefined
): RiskAssigneeIdentity {
  return buildAssigneeIdentity(user);
}

export function riskMatchesAssignee(
  owner: string | null | undefined,
  assignee: RiskAssigneeIdentity
): boolean {
  return ownerMatchesAssignee(owner, assignee);
}

export function filterRiskItemsForAssignee(
  risks: RiskItem[],
  assignee: RiskAssigneeIdentity
): RiskItem[] {
  if (assignee.aliases.length === 0) return [];
  return risks.filter((risk) => riskMatchesAssignee(risk.owner, assignee));
}
