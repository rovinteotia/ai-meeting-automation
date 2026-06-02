import { NotebookDetailsView } from "@/features/onenote/components/NotebookDetailsView";
import { getNotebookDetailsPageData } from "@/features/onenote/server/onenote-details-page";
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
