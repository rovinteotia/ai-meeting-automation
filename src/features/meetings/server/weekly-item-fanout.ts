import "server-only";

export type FanoutItemsInput = {
  summaryId: string;
  seriesKey: string;
  pageTitle: string;
  actionItems?: Record<string, unknown>[] | null;
  riskItems?: Record<string, unknown>[] | null;
  decisionItems?: Record<string, unknown>[] | null;
  followUpActivities?: Record<string, unknown>[] | null;
};

export async function fanoutWeeklyItems(input: FanoutItemsInput): Promise<void> {
  // no-op
}
