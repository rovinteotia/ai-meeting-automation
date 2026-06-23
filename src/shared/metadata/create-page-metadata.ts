import type { Metadata } from "next";
import { APP_CONFIG } from "@/shared/config/constants";

type CreatePageMetadataInput = {
  title: string;
  description: string;
};

export function createPageMetadata({
  title,
  description,
}: CreatePageMetadataInput): Metadata {
  const fullTitle = title === APP_CONFIG.NAME ? title : `${title} | ${APP_CONFIG.NAME}`;

  return {
    title: fullTitle,
    description,
    openGraph: {
      title: fullTitle,
      description,
      type: "website",
    },
  };
}

