import { OneDriveFolderView } from "@/features/onedrive/components/OneDriveFolderView";
import { getOneDriveFolderPageData } from "@/features/onedrive/server/onedrive-page";
import { createPageMetadata } from "@/shared/metadata/create-page-metadata";

export const metadata = createPageMetadata({
  title: "OneDrive",
  description: "Browse synced meeting summaries, transcripts, and archived task files.",
});

type OneDriveFolderPageProps = {
  searchParams: Promise<{ folder?: string | string[] }>;
};

export default async function OneDriveFolderPage({ searchParams }: OneDriveFolderPageProps) {
  const { folder } = await searchParams;
  const pageData = await getOneDriveFolderPageData(folder);
  return <OneDriveFolderView {...pageData} />;
}

