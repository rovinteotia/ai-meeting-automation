import { ROUTES } from "@/shared/config/constants";

export function buildNotebookDetailHref(
  notebookId: string,
  sectionId?: string,
  pageId?: string
): string {
  const basePath = `${ROUTES.NOTEBOOK_DETAIL}/${encodeURIComponent(notebookId)}`;
  const params = new URLSearchParams();

  if (sectionId) {
    params.set("section", sectionId);
  }

  if (sectionId && pageId) {
    params.set("page", pageId);
  }

  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}
