import { describe, expect, it } from "vitest";
import { runLimited } from "./pool.ts";

/** A task that records how many tasks are running at once while it waits one tick. */
function counted(value: number, state: { running: number; peak: number }) {
	return async () => {
		state.running += 1;
		state.peak = Math.max(state.peak, state.running);
		await new Promise((resolve) => setTimeout(resolve, 1));
		state.running -= 1;
		return value;
	};
}

describe("runLimited", () => {
	it("returns the results in the order of the tasks", async () => {
		const slowFirst = [
			async () => {
				await new Promise((resolve) => setTimeout(resolve, 5));
				return "a";
			},
			async () => "b",
			async () => "c",
		];
		expect(await runLimited(slowFirst, 3)).toEqual(["a", "b", "c"]);
	});

	it("never runs more tasks at once than the limit", async () => {
		const state = { running: 0, peak: 0 };
		const tasks = [1, 2, 3, 4, 5, 6, 7].map((n) => counted(n, state));
		expect(await runLimited(tasks, 3)).toEqual([1, 2, 3, 4, 5, 6, 7]);
		expect(state.peak).toBe(3);
	});

	it("treats a limit below 1 as 1, and runs nothing for no tasks", async () => {
		const state = { running: 0, peak: 0 };
		await runLimited([counted(1, state), counted(2, state)], 0);
		expect(state.peak).toBe(1);
		expect(await runLimited([], 3)).toEqual([]);
	});
});
