import type { Session } from "next-auth";
import type { Task } from "@/features/tasks/types";
import {
  buildAssigneeIdentity,
  ownerMatchesAssignee,
  type AssigneeIdentity,
} from "@/shared/utils/assignee-utils";

export type TaskAssigneeIdentity = AssigneeIdentity;

export function buildTaskAssigneeIdentity(
  user: Session["user"] | null | undefined
): TaskAssigneeIdentity {
  return buildAssigneeIdentity(user);
}

export function taskMatchesAssignee(
  owner: string | null | undefined,
  assignee: TaskAssigneeIdentity
): boolean {
  return ownerMatchesAssignee(owner, assignee);
}

export function filterTasksForAssignee(
  tasks: Task[],
  assignee: TaskAssigneeIdentity
): Task[] {
  if (assignee.aliases.length === 0) return [];
  return tasks.filter((task) => taskMatchesAssignee(task.owner, assignee));
}
