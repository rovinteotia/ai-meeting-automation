import type { Session } from "next-auth";
import type { Task } from "@/features/tasks/types/tasks-types";

export type TaskAssigneeIdentity = {
  aliases: string[];
  displayName: string | null;
  email: string | null;
};

function normalizeToken(value: string): string {
  return value.trim().toLocaleLowerCase();
}

function tokenizeName(value: string): string[] {
  const trimmed = value.trim();
  if (!trimmed) {
    return [];
  }

  const collapsed = trimmed.replace(/\s+/g, " ");
  const tokens = new Set<string>([collapsed.toLocaleLowerCase()]);
  const parts = collapsed.split(" ");

  if (parts.length >= 2) {
    tokens.add(`${parts[0]} ${parts[parts.length - 1]}`.toLocaleLowerCase());
  }

  return Array.from(tokens);
}

export function buildTaskAssigneeIdentity(
  user: Session["user"] | null | undefined
): TaskAssigneeIdentity {
  const aliases = new Set<string>();
  const displayName = user?.name?.trim() || null;
  const email = user?.email?.trim().toLocaleLowerCase() || null;

  if (displayName) {
    for (const alias of tokenizeName(displayName)) {
      aliases.add(alias);
    }
  }

  if (email) {
    aliases.add(email);

    const localPart = email.split("@")[0]?.replace(/[._-]+/g, " ").trim();
    if (localPart) {
      for (const alias of tokenizeName(localPart)) {
        aliases.add(alias);
      }
    }
  }

  return {
    aliases: Array.from(aliases),
    displayName,
    email,
  };
}

export function taskMatchesAssignee(
  owner: string | null | undefined,
  assignee: TaskAssigneeIdentity
): boolean {
  if (!owner) {
    return false;
  }

  const normalizedOwner = normalizeToken(owner);
  return assignee.aliases.includes(normalizedOwner);
}

export function filterTasksForAssignee(
  tasks: Task[],
  assignee: TaskAssigneeIdentity
): Task[] {
  if (assignee.aliases.length === 0) {
    return [];
  }

  return tasks.filter((task) => taskMatchesAssignee(task.owner, assignee));
}
