import type { z } from "zod";
import type { GraphChatSchema } from "@/lib/validators/project";

export type GraphChat = z.infer<typeof GraphChatSchema>;

export type Project = {
  id: string;
  name: string;
  source: "teams-chat";
  createdDateTime?: string | null;
  lastUpdatedDateTime?: string | null;
  webUrl?: string | null;
};
