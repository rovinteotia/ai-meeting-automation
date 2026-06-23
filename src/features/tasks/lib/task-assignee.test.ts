import { describe, expect, it } from "vitest";
import {
  buildTaskAssigneeIdentity,
  filterTasksForAssignee,
  taskMatchesAssignee,
} from "./task-assignee";
import type { Task } from "../types";

describe("task assignee identity", () => {
  it("builds stable aliases from display name and email", () => {
    const assignee = buildTaskAssigneeIdentity({
      name: "Achman Saxena",
      email: "achman.saxena@example.com",
    });

    expect(assignee.displayName).toBe("Achman Saxena");
    expect(assignee.email).toBe("achman.saxena@example.com");
    expect(assignee.aliases).toEqual(
      expect.arrayContaining([
        "achman saxena",
        "achman.saxena@example.com",
      ])
    );
  });

  it("matches tasks using stable aliases instead of exact display-name only", () => {
    const assignee = buildTaskAssigneeIdentity({
      name: "Achman Saxena",
      email: "achman.saxena@example.com",
    });

    expect(taskMatchesAssignee("achman.saxena@example.com", assignee)).toBe(true);
    expect(taskMatchesAssignee("Achman Saxena", assignee)).toBe(true);
    expect(taskMatchesAssignee("Someone Else", assignee)).toBe(false);
  });

  it("filters tasks to the current assignee", () => {
    const tasks: Task[] = [
      {
        id: 1,
        task: "Ship auth changes",
        owner: "achman.saxena@example.com",
        deadlineText: null,
        deadlineIso: null,
        notes: null,
        status: "open",
        updatedAt: null,
        completedAt: null,
        dismissedAt: null,
        meetingSubject: "Sprint Review",
        meetingDate: "2026-05-15T10:00:00.000Z",
      },
      {
        id: 2,
        task: "Review sync logs",
        owner: "Someone Else",
        deadlineText: null,
        deadlineIso: null,
        notes: null,
        status: "open",
        updatedAt: null,
        completedAt: null,
        dismissedAt: null,
        meetingSubject: "Sprint Review",
        meetingDate: "2026-05-15T10:00:00.000Z",
      },
    ];

    const filtered = filterTasksForAssignee(
      tasks,
      buildTaskAssigneeIdentity({
        name: "Achman Saxena",
        email: "achman.saxena@example.com",
      })
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.id).toBe(1);
  });
});
