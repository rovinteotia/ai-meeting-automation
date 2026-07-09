import { beforeEach, describe, expect, it, vi } from "vitest";
import { getServerSession } from "next-auth";
import { triggerPendingWeeklySyncAction } from "./sync.action";
import { planWeeklySyncWorkItems } from "@/features/meetings/server/sync-planner";
import { enqueueSyncJobs } from "@/features/meetings/server/sync-queue";
import { kickoffProcessingChain } from "@/features/meetings/server/sync-trigger";

vi.mock("@/shared/config/env", () => ({
  authEnv: {
    AZURE_CLIENT_ID: "mock",
    AZURE_TENANT_ID: "mock",
    MICROSOFT_CLIENT_SECRET: "mock",
    NEXTAUTH_SECRET: "mock",
  },
}));

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/features/auth/server/auth-options", () => ({
  authOptions: {},
}));

vi.mock("@/features/meetings/server/sync-planner", () => ({
  planWeeklySyncWorkItems: vi.fn(),
}));

vi.mock("@/features/meetings/server/sync-queue", () => ({
  enqueueSyncJobs: vi.fn(),
}));

vi.mock("@/features/meetings/server/sync-trigger", () => ({
  kickoffProcessingChain: vi.fn(),
}));

describe("triggerPendingWeeklySyncAction", () => {
  beforeEach(() => {
    vi.mocked(getServerSession).mockResolvedValue({
      accessToken: "graph-token",
      user: { email: "achman@example.com" },
    });
    vi.mocked(planWeeklySyncWorkItems).mockResolvedValue({
      workItems: [{ userEmail: "achman@example.com", seriesKey: "key1", pageTitle: "Week 1", sectionName: "sec1" } as unknown],
      segmentsLabel: "June - Week 1",
    });
    vi.mocked(enqueueSyncJobs).mockResolvedValue(1);
  });

  it("delegates manual sync to enqueueing background jobs", async () => {
    const result = await triggerPendingWeeklySyncAction();

    expect(planWeeklySyncWorkItems).toHaveBeenCalledWith("graph-token", "achman@example.com");
    expect(enqueueSyncJobs).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ pageTitle: "Week 1" })]),
      "achman@example.com"
    );
    expect(kickoffProcessingChain).toHaveBeenCalled();
    expect(result.success).toBe(true);
  });
});
