import "server-only";
import type { GraphChatMember } from "@/features/projects/types/project.types";
import type { ChatMessageSnippet } from "@/features/projects/server/ai/service";

// ---------------------------------------------------------------------------
// Participant helpers
// ---------------------------------------------------------------------------

export function getParticipantNames(
  members: GraphChatMember[],
  messages: ChatMessageSnippet[]
): string[] {
  const memberNames = [
    ...new Set(
      members
        .map((m) => m.displayName?.trim())
        .filter((n): n is string => Boolean(n))
    ),
  ];
  if (memberNames.length > 0) return memberNames;
  return [
    ...new Set(
      messages
        .map((m) => m.author.trim())
        .filter((n): n is string => Boolean(n))
    ),
  ];
}

export function getMemberRolePriority(member: GraphChatMember): number {
  const roles = (member.roles ?? []).map((r) => r.trim().toLocaleLowerCase());
  if (roles.some((r) => r.includes("owner"))) return 3;
  if (roles.some((r) => r.includes("organizer"))) return 2;
  if (roles.some((r) => r.includes("admin"))) return 1;
  return 0;
}

export function getProjectManagerName(members: GraphChatMember[]): string | null {
  const ranked = members
    .map((m) => ({ name: m.displayName?.trim() ?? "", priority: getMemberRolePriority(m) }))
    .filter((m) => m.name && m.priority > 0)
    .sort((a, b) => b.priority - a.priority || a.name.localeCompare(b.name));
  return ranked[0]?.name ?? null;
}

export function labelProjectManager(participants: string[], managerName: string | null): string[] {
  if (!participants.length || !managerName) return participants;
  const normalized = managerName.trim().toLocaleLowerCase();
  return participants.map((p) =>
    p.trim().toLocaleLowerCase() === normalized ? `${p} (Project Manager)` : p
  );
}

