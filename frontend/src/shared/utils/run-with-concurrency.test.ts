import { describe, expect, it } from "vitest";
import { runWithConcurrency } from "./run-with-concurrency";

describe("runWithConcurrency", () => {
  it("processes every item while respecting the concurrency cap", async () => {
    const items = [1, 2, 3, 4, 5, 6];
    const visited: number[] = [];
    let activeWorkers = 0;
    let maxActiveWorkers = 0;

    await runWithConcurrency(items, 2, async (item) => {
      activeWorkers += 1;
      maxActiveWorkers = Math.max(maxActiveWorkers, activeWorkers);

      await new Promise((resolve) => setTimeout(resolve, 10));
      visited.push(item);
      activeWorkers -= 1;
    });

    expect(maxActiveWorkers).toBeLessThanOrEqual(2);
    expect(visited.sort((a, b) => a - b)).toEqual(items);
  });

  it("normalizes invalid concurrency values to at least one worker", async () => {
    const visited: number[] = [];

    await runWithConcurrency([1, 2, 3], 0, async (item) => {
      visited.push(item);
    });

    expect(visited).toEqual([1, 2, 3]);
  });
});
