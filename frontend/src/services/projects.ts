import type { GraphChat, Project } from "@/types/project";
import { API } from "@/lib/constants";
import { logErrorTrace } from "@/lib/error-utils";
import {
  GraphChatSchema,
  GraphCollectionResponseSchema,
} from "@/lib/validators/project";
import { assertGraphAuth, fetchGraphWithRetry } from "@/services/graph";

function mapChatToProject(chat: GraphChat): Project | null {
  const name = chat.topic?.trim();

  if (chat.chatType !== "group" || !name) {
    return null;
  }

  return {
    id: chat.id,
    name,
    source: "teams-chat",
    createdDateTime: chat.createdDateTime,
    lastUpdatedDateTime: chat.lastUpdatedDateTime,
    webUrl: chat.webUrl,
  };
}

export async function getProjects(accessToken: string): Promise<Project[]> {
  const params = new URLSearchParams({
    "$select": "id,topic,chatType,createdDateTime,lastUpdatedDateTime,webUrl",
    "$top": "50",
  });

  let url = `${API.GRAPH_BASE_URL}/me/chats?${params.toString()}`;
  const projects: Project[] = [];

  while (url) {
    const res = await fetchGraphWithRetry(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });

    await assertGraphAuth(res);

    if (!res.ok) {
      const text = await res.text();
      logErrorTrace("Failed to load projects from Microsoft Graph", text, {
        status: res.status,
      });
      return projects;
    }

    const rawData = await res.json();
    const parsed = GraphCollectionResponseSchema(GraphChatSchema).safeParse(rawData);

    if (!parsed.success) {
      logErrorTrace("Microsoft Graph returned an unexpected projects payload", parsed.error);
      return projects;
    }

    const data = parsed.data;

    for (const chat of data.value ?? []) {
      const project = mapChatToProject(chat);
      if (project) {
        projects.push(project);
      }
    }

    url = data["@odata.nextLink"] ?? "";
  }

  return projects.sort((a, b) => a.name.localeCompare(b.name));
}
