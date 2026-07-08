import { beforeEach, describe, expect, it, vi } from "vitest";
import { getServerSession } from "next-auth";
import { triggerPendingWeeklySyncAction } from "./sync.action";
import { syncWeeklyTranscriptsToOneNote } from "@/features/meetings/server/weekly-sync-service";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/features/auth/server/auth-options", () => ({
  authOptions: {},
}));

vi.mock("@/features/meetings/server/weekly-sync-service", () => ({
  syncWeeklyTranscriptsToOneNote: vi.fn(),
}));

describe("triggerPendingWeeklySyncAction", () => {
  beforeEach(() => {
    vi.mocked(getServerSession).mockResolvedValue({
      accessToken: "graph-token",
      user: { email: "achman@example.com" },
    });
    vi.mocked(syncWeeklyTranscriptsToOneNote).mockResolvedValue({
      success: true,
      message: "Weekly sync completed",
      weekLabel: "June - Week 1, July - Week 1",
      segments: [],
    });
  });

  it("delegates manual sync to the canonical weekly catch-up service", async () => {
    const result = await triggerPendingWeeklySyncAction();

    expect(syncWeeklyTranscriptsToOneNote).toHaveBeenCalledWith(
      "graph-token",
      "achman@example.com"
    );
    expect(result.success).toBe(true);
  });
});
