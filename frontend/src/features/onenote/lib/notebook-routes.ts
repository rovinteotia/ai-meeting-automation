import { ROUTES } from "@/shared/config/constants";

export function buildNotebookDetailHref(
  notebookId: string,
  sectionId?: string
): string {
  const basePath = `${ROUTES.NOTEBOOK_DETAIL}/${encodeURIComponent(notebookId)}`;

  if (!sectionId) {
    return basePath;
  }

  return `${basePath}?section=${encodeURIComponent(sectionId)}`;
}
