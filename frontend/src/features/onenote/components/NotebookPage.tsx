import { NotebookWorkspaceView } from "@/features/onenote/index.client";
import { getNotebookPageData } from "@/features/onenote";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "Notebook",
  description:
    "Browse and create Microsoft OneNote notebooks from Workspace.AI.",
});

export default async function NotebookPage() {
  const pageData = await getNotebookPageData();

  return <NotebookWorkspaceView {...pageData} />;
}
