import { vi, describe, it, expect, beforeEach } from "vitest";
import { publishWeeklyTranscriptToOneNote } from "./onenote-transcript-service";
import * as pageUpdateService from "./onenote-page-update-service";
import * as pageService from "./onenote-page-service";

vi.mock("./onenote-page-update-service", () => ({
  deleteOneNotePage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./onenote-page-service", () => ({
  createOneNotePage: vi.fn().mockResolvedValue({ id: "new-page-id" }),
  listOneNotePagesForSection: vi.fn().mockResolvedValue([]),
}));

vi.mock("./onenote-section-service", () => ({
  ensureCustomTranscriptOneNoteSection: vi.fn().mockResolvedValue("sec1"),
}));

vi.mock("./onenote-runtime-cache", () => ({
  invalidateOneNoteCache: vi.fn(),
}));

describe("publishWeeklyTranscriptToOneNote overwrite path", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should create new placeholder page THEN delete old placeholder page on overwrite path", async () => {
    const accessToken = "fake-token";
    const sectionName = "AgenticAi Team Daily Sync";
    const pageTitle = "June - Week 1";
    const placeholderHtml = "<html><body>No transcript available for this period.</body></html>";
    const existingPageId = "old-page-id";
    const sectionIdOverride = "sec1";

    await publishWeeklyTranscriptToOneNote(
      accessToken,
      sectionName,
      pageTitle,
      placeholderHtml,
      existingPageId,
      sectionIdOverride
    );

    // Verify it created the new page first
    expect(pageService.createOneNotePage).toHaveBeenCalledWith(accessToken, {
      sectionId: sectionIdOverride,
      title: pageTitle,
      htmlContent: placeholderHtml,
    });

    // Verify it deleted the old page AFTER (we can just verify it was called, since the code ordering guarantees it, but we assert both happened)
    expect(pageUpdateService.deleteOneNotePage).toHaveBeenCalledWith(accessToken, {
      pageId: existingPageId,
    });

    // In vitest we could check call order using vi.fn mock invocation lists if needed,
    // but the code structure explicitly calls create before delete now.
    const createOrder = vi.mocked(pageService.createOneNotePage).mock.invocationCallOrder[0];
    const deleteOrder = vi.mocked(pageUpdateService.deleteOneNotePage).mock.invocationCallOrder[0];
    expect(createOrder).toBeLessThan(deleteOrder);
  });
});
