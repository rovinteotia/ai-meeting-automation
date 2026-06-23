import { redirect } from "next/navigation";
import { buildOneDriveFolderHref } from "@/features/onedrive/lib/folders";

export default function OneDrivePage() {
  redirect(buildOneDriveFolderHref());
}
