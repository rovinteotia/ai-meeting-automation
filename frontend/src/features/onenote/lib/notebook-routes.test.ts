import { describe, expect, it } from "vitest";

import { ROUTES } from "@/shared/config/constants";
import { buildNotebookDetailHref } from "./notebook-routes";

describe("notebook route helpers", () => {
  it("builds encoded notebook detail routes", () => {
    expect(buildNotebookDetailHref("Notebook 1")).toBe(
      `${ROUTES.NOTEBOOK_DETAIL}/Notebook%201`
    );
  });

  it("includes section and page selection query params", () => {
    expect(buildNotebookDetailHref("nb", "section 1", "page 1")).toBe(
      `${ROUTES.NOTEBOOK_DETAIL}/nb?section=section+1&page=page+1`
    );
  });

  it("does not include page without a section", () => {
    expect(buildNotebookDetailHref("nb", undefined, "page 1")).toBe(
      `${ROUTES.NOTEBOOK_DETAIL}/nb`
    );
  });
});
