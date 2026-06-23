import { describe, expect, it } from "vitest";

import {
  createOneNoteNotebookSchema,
  updateOneNoteNotebookSchema,
} from "./onenote-notebook-schema";

describe("OneNote notebook validators", () => {
  it("trims and accepts valid notebook names", () => {
    expect(createOneNoteNotebookSchema.parse({ displayName: " Product Notes " })).toEqual({
      displayName: "Product Notes",
    });
  });

  it("rejects unsupported notebook characters", () => {
    const parsed = createOneNoteNotebookSchema.safeParse({
      displayName: "Product/Notes",
    });

    expect(parsed.success).toBe(false);
  });

  it("requires ids for update actions", () => {
    const parsed = updateOneNoteNotebookSchema.safeParse({
      notebookId: "",
      displayName: "Product Notes",
    });

    expect(parsed.success).toBe(false);
  });
});
