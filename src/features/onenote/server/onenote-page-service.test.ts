import { describe, expect, it, vi, beforeEach } from "vitest";
import { createOneNotePage, listOneNotePagesForSection } from "./onenote-page-service";
import { fetchGraphWithRetry } from "@/server/clients/graph-client";
import { clearOneNoteRuntimeCache } from "@/features/onenote/server/onenote-runtime-cache";
import { clearAuthoritativePageTitles } from "@/features/onenote/server/onenote-page-title-cache";
import type { OneNotePage } from "@/features/onenote/types";

vi.mock("@/server/clients/graph-client", () => ({
  fetchGraphWithRetry: vi.fn(),
  assertGraphAuth: vi.fn(),
}));

describe("OneNote Page Service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearOneNoteRuntimeCache();
    clearAuthoritativePageTitles();
  });

  describe("Multi-Page Sync Bug Fix", () => {
    it("ensures page-list reads the authoritative title for every page created, overcoming Graph indexing delays", async () => {
      const accessToken = "fake-token";
      const sectionId = "section-1";

      const pagesToCreate = [
        "June - Week 1",
        "June - Week 2",
        "June - Week 3",
        "June - Week 4",
        "June - Week 5",
        "July - Week 1",
      ];

      const createdGraphPages: OneNotePage[] = [];

      // Simulate sequential multi-page creation where Graph returns "Untitled page" for the POST
      // response due to asynchronous title indexing.
      for (let i = 0; i < pagesToCreate.length; i++) {
        const title = pagesToCreate[i];
        const pageId = `page-${i}`;
        
        const mockCreateResponse = {
          ok: true,
          json: async () => ({
            id: pageId,
            title: "Untitled page",
            createdDateTime: new Date().toISOString(),
            lastModifiedDateTime: new Date().toISOString(),
            links: { oneNoteWebUrl: { href: "" }, oneNoteClientUrl: { href: "" } },
          }),
        };

        vi.mocked(fetchGraphWithRetry).mockResolvedValueOnce(mockCreateResponse as unknown as Response);

        await createOneNotePage(accessToken, { sectionId, title });

        // Add to our mock Graph database so the list fetch returns them
        createdGraphPages.push({
          id: pageId,
          title: "Untitled page", // Graph still hasn't indexed the title!
          createdDateTime: new Date().toISOString(),
          lastModifiedDateTime: new Date().toISOString(),
          links: { oneNoteWebUrl: { href: "" }, oneNoteClientUrl: { href: "" } },
        });

        // Simulate 15-second delay causing the page-list cache to expire
        // We just clear it manually to simulate expiration.
        clearOneNoteRuntimeCache();
      }

      // Now, simulate the UI hitting the page-list endpoint immediately after the sync finishes.
      // The Graph API will return "Untitled page" for all these recently created pages.
      const mockListResponse = {
        ok: true,
        json: async () => ({
          value: createdGraphPages,
        }),
      };

      vi.mocked(fetchGraphWithRetry).mockResolvedValueOnce(mockListResponse as unknown as Response);

      const finalPages = await listOneNotePagesForSection(accessToken, sectionId);

      // Verify that EVERY page has its correct authoritative title applied,
      // NOT "Untitled page", even though Graph returned "Untitled page".
      expect(finalPages).toHaveLength(6);
      const finalTitles = finalPages.map((p) => p.title).sort();
      const expectedTitles = [...pagesToCreate].sort();
      
      expect(finalTitles).toEqual(expectedTitles);
      expect(finalTitles).not.toContain("Untitled page");
    });
  });
});
