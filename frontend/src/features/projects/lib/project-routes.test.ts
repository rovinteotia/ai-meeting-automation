import { describe, expect, it } from "vitest";

import { ROUTES } from "@/shared/config/constants";
import { buildProjectDetailHref } from "./project-routes";

describe("project route helpers", () => {
  it("builds encoded project detail routes from central constants", () => {
    expect(buildProjectDetailHref("Project Alpha/Beta")).toBe(
      `${ROUTES.PROJECTS}/Project%20Alpha%2FBeta`
    );
  });
});
