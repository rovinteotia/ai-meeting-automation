import { ROUTES } from "@/shared/config/constants";

export function buildProjectDetailHref(projectId: string): string {
  return `${ROUTES.PROJECTS}/${encodeURIComponent(projectId)}`;
}
