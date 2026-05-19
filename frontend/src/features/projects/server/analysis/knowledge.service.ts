import "server-only";

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { ProjectKnowledgeSource } from "@/features/projects/types/project-types";

const DOCUMENTATION_DIR = path.join(process.cwd(), "..", "documentation");
const MAX_MATCHED_SOURCES = 3;
const MAX_SECTION_LENGTH = 1200;

type KnowledgeDocument = {
  title: string;
  path: string;
  content: string;
};

export type ProjectKnowledgeContext = {
  sources: ProjectKnowledgeSource[];
  excerpts: string[];
};

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function tokenize(value: string): string[] {
  return normalizeWhitespace(value)
    .toLocaleLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3);
}

function getQueryTokens(chatTopic: string, messages: string[]): string[] {
  return [...new Set(tokenize([chatTopic, ...messages].join(" ")))];
}

function getMarkdownTitle(content: string, fallback: string): string {
  const headingMatch = content.match(/^#\s+(.+)$/m);
  return headingMatch?.[1]?.trim() || fallback;
}

function splitMarkdownSections(content: string): string[] {
  const normalizedContent = content.replace(/\r\n/g, "\n");
  const sections = normalizedContent
    .split(/\n(?=#{1,6}\s)/g)
    .map((section) => normalizeWhitespace(section))
    .filter(Boolean);

  return sections.length > 0 ? sections : [normalizeWhitespace(content)];
}

function scoreDocument(content: string, queryTokens: string[]): number {
  if (queryTokens.length === 0) {
    return 0;
  }

  const normalizedContent = content.toLocaleLowerCase();
  return queryTokens.reduce((score, token) => {
    if (!normalizedContent.includes(token)) {
      return score;
    }

    return score + Math.min(3, normalizedContent.split(token).length - 1);
  }, 0);
}

function getTopSections(content: string, queryTokens: string[]): string[] {
  return splitMarkdownSections(content)
    .map((section) => ({
      section,
      score: scoreDocument(section, queryTokens),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((item) => item.section.slice(0, MAX_SECTION_LENGTH));
}

async function loadKnowledgeDocuments(): Promise<KnowledgeDocument[]> {
  let entries;
  try {
    entries = await readdir(DOCUMENTATION_DIR, { withFileTypes: true });
  } catch {
    // documentation directory is absent or unreadable â€” skip gracefully
    return [];
  }

  const markdownFiles = entries.filter((entry) => entry.isFile() && entry.name.endsWith(".md"));

  const documents = await Promise.all(
    markdownFiles.map(async (file) => {
      const fullPath = path.join(DOCUMENTATION_DIR, file.name);
      try {
        const content = await readFile(fullPath, "utf8");
        return {
          title: getMarkdownTitle(content, file.name.replace(/\.md$/i, "")),
          path: fullPath,
          content,
        };
      } catch {
        return null;
      }
    })
  );

  return documents.filter((doc): doc is KnowledgeDocument => doc !== null);
}

export async function resolveProjectKnowledgeContext(input: {
  chatTopic: string;
  messageContents: string[];
}): Promise<ProjectKnowledgeContext> {
  const documents = await loadKnowledgeDocuments();
  const queryTokens = getQueryTokens(input.chatTopic, input.messageContents);

  const ranked = documents
    .map((document) => ({
      document,
      score: scoreDocument(`${document.title}\n${document.content}`, queryTokens),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_MATCHED_SOURCES);

  return {
    sources: ranked.map(({ document }) => ({
      title: document.title,
      path: document.path,
    })),
    excerpts: ranked.flatMap(({ document }) => getTopSections(document.content, queryTokens)),
  };
}

