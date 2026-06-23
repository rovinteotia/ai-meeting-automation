import { NotebookWorkspaceView } from "@/features/onenote/components/NotebookWorkspaceView";
import { getNotebookPageData } from "@/features/onenote/server/onenote-page";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "Notebook",
  description:
    "Browse and create Microsoft OneNote notebooks from Workspace.AI.",
});

export default async function NotebookPage() {
  const pageData = await getNotebookPageData(true);
  return <NotebookWorkspaceView {...pageData} />;
}
