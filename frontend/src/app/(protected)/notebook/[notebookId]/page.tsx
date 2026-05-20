import { getNotebookDetailsPageData } from "@/features/onenote";
import { NotebookDetailsView } from "@/features/onenote/index.client";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "Notebook details",
  description:
    "Inspect OneNote notebook sections and pages inside Workspace.AI.",
});

type NotebookDetailsPageProps = {
  params: Promise<{
    notebookId: string;
  }>;
  searchParams: Promise<{
    section?: string;
    page?: string;
  }>;
};

export default async function NotebookDetailsPage({
  params,
  searchParams,
}: NotebookDetailsPageProps) {
  const [{ notebookId }, { section, page }] = await Promise.all([params, searchParams]);
  const pageData = await getNotebookDetailsPageData(notebookId, section, page);

  return <NotebookDetailsView {...pageData} />;
}
