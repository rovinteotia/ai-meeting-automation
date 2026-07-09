import { vi, describe, it, expect, beforeEach } from "vitest";
import { publishWeeklyTranscriptToOneNote } from "./onenote-transcript-service";
import * as pageUpdateService from "./onenote-page-update-service";
import * as pageService from "./onenote-page-service";

vi.mock("./onenote-page-update-service", () => ({
  deleteOneNotePage: vi.fn().mockResolvedValue(undefined),
  updateOneNotePageHtmlContent: vi.fn().mockResolvedValue(undefined),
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

  it("should update the existing placeholder page on overwrite path", async () => {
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

    expect(pageUpdateService.updateOneNotePageHtmlContent).toHaveBeenCalledWith(accessToken, {
      pageId: existingPageId,
      content: placeholderHtml,
    });
  });
});
