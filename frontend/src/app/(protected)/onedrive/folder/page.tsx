import { OneDriveFolderView } from "@/features/onedrive/components/OneDriveFolderView";
import { getOneDriveFolderPageData } from "@/features/onedrive/server/pages/onedrive.page";

type OneDriveFolderPageProps = {
  searchParams: Promise<{ folder?: string | string[] }>;
};

export default async function OneDriveFolderPage({ searchParams }: OneDriveFolderPageProps) {
  const { folder } = await searchParams;
  const pageData = await getOneDriveFolderPageData(folder);
  return <OneDriveFolderView {...pageData} />;
}

