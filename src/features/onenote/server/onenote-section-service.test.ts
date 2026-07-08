import { describe, expect, it, vi, beforeEach } from "vitest";

import { sanitizeOneNoteSectionName } from "./onenote-section-service";
import { clearOneNoteRuntimeCache } from "@/features/onenote/server/onenote-runtime-cache";

describe("sanitizeOneNoteSectionName", () => {
  it("replaces spaces and special chars with dashes and collapses", () => {
    expect(sanitizeOneNoteSectionName("World Yoga Day Session")).toBe("World-Yoga-Day-Session");
  });

  it("replaces disallowed characters with dashes", () => {
    expect(sanitizeOneNoteSectionName("Product?Notes*Rocks")).toBe("Product-Notes-Rocks");
  });

  it("collapses multiple disallowed characters into one dash", () => {
    expect(sanitizeOneNoteSectionName("A?*B")).toBe("A-B");
  });

  it("strips leading dashes", () => {
    expect(sanitizeOneNoteSectionName("??Hello")).toBe("Hello");
  });

  it("strips trailing dashes", () => {
    expect(sanitizeOneNoteSectionName("Hello??")).toBe("Hello");
  });

  it("strips leading and trailing whitespace", () => {
    expect(sanitizeOneNoteSectionName("  Hello  ")).toBe("Hello");
  });

  it("handles trailing special characters like exclamation marks", () => {
    expect(sanitizeOneNoteSectionName("World Yoga Day Session !!!")).toBe("World-Yoga-Day-Session");
  });

  it("handles names with mixed special characters", () => {
    expect(sanitizeOneNoteSectionName("Meeting <Team> & 'Notes' #1")).toBe("Meeting-Team-Notes-1");
  });

  it("returns 'Untitled Section' for an empty name", () => {
    expect(sanitizeOneNoteSectionName("")).toBe("Untitled Section");
  });

  it("returns 'Untitled Section' for a name with only disallowed chars", () => {
    const ugly = "?*\\/:< >|&#'\u0022%~";
    expect(sanitizeOneNoteSectionName(ugly)).toBe("Untitled Section");
  });

  it("trims and normalizes", () => {
    expect(sanitizeOneNoteSectionName("  Hello---World  ")).toBe("Hello-World");
  });

  it("is consistent between lookup and creation paths", () => {
    const rawName = "World Yoga Day Session";
    const sanitized = sanitizeOneNoteSectionName(rawName);
    const reSanitized = sanitizeOneNoteSectionName(sanitized);
    expect(sanitized).toBe(reSanitized);
  });
});

describe("createOneNoteSection 409 recovery (integration)", () => {
  beforeEach(() => {
    clearOneNoteRuntimeCache();
  });

  it("recovers from 409 by re-fetching sections and matching via sanitized name", async () => {
    const { createOneNoteSection } = await import("./onenote-section-service");
    const graphClient = await import("@/server/clients/graph-client");

    // The existing section stored in OneNote (note: trailing "!!!" may have been
    // silently stripped or normalized by Graph — we simulate that here).
    const existingSection = {
      id: "existing-section-123",
      displayName: "World-Yoga-Day-Session",  // Graph stored without "!!!"
      createdDateTime: "2026-06-01T00:00:00Z",
      lastModifiedDateTime: "2026-06-01T00:00:00Z",
      links: { oneNoteWebUrl: { href: "" }, oneNoteClientUrl: { href: "" } },
    };

    // Mock the POST that would create a section — returns 409
    const fetchSpy = vi.spyOn(graphClient, "fetchGraphWithRetry");

    const createResponse = {
      status: 409,
      ok: false,
      headers: new Headers({ "Content-Type": "application/json" }),
      json: () => Promise.resolve({ error: { message: "Item with this name already exists" } }),
      text: () => Promise.resolve(""),
      clone: () => createResponse,
    } as unknown as Response;

    const listResponse = {
      status: 200,
      ok: true,
      headers: new Headers({ "Content-Type": "application/json" }),
      json: () =>
        Promise.resolve({
          value: [existingSection],
        }),
      text: () => Promise.resolve(""),
      clone: () => listResponse,
    } as unknown as Response;

    // First call: list sections (before create, via listOneNoteSections)
    // But listOneNoteSections may be cached, so we need to handle both caching and re-fetch
    // On 409: createOneNoteSection re-fetches sections via listOneNoteSections
    // We set up spy to return listResponse for GET-style requests and createResponse for POST
    fetchSpy.mockImplementation(async (url: string, options?: RequestInit) => {
      if (!options || options.method === "GET" || options.method === undefined) {
        return listResponse;
      }
      return createResponse;
    });

    const result = await createOneNoteSection("fake-token", {
      notebookId: "notebook-456",
      displayName: "World Yoga Day Session !!!",
    });

    // Should have recovered by finding the existing section via sanitized name comparison
    expect(result.id).toBe("existing-section-123");
    expect(result.displayName).toBe("World-Yoga-Day-Session");

    fetchSpy.mockRestore();
  });

  it("throws when 409 occurs and no section matches after sanitized comparison", async () => {
    const { createOneNoteSection } = await import("./onenote-section-service");
    const graphClient = await import("@/server/clients/graph-client");

    const createResponse = {
      status: 409,
      ok: false,
      headers: new Headers({ "Content-Type": "application/json" }),
      json: () => Promise.resolve({ error: { message: "Item exists" } }),
      text: () => Promise.resolve(""),
      clone: () => createResponse,
    } as unknown as Response;

    const emptyListResponse = {
      status: 200,
      ok: true,
      headers: new Headers({ "Content-Type": "application/json" }),
      json: () => Promise.resolve({ value: [{ id: "other", displayName: "Completely Different" }] }),
      text: () => Promise.resolve(""),
      clone: () => emptyListResponse,
    } as unknown as Response;

    const fetchSpy = vi.spyOn(graphClient, "fetchGraphWithRetry");
    fetchSpy.mockImplementation(async (url: string, options?: RequestInit) => {
      if (!options || options.method === "GET" || options.method === undefined) {
        return emptyListResponse;
      }
      return createResponse;
    });

    await expect(
      createOneNoteSection("fake-token", {
        notebookId: "notebook-456",
        displayName: "World Yoga Day Session",
      })
    ).rejects.toThrow();

    fetchSpy.mockRestore();
  });
});
