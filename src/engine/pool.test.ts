import { describe, expect, it } from "vitest";
import { limiter } from "./pool.ts";

/** A task that records how many tasks are running at once while it waits a moment. */
function counted(value: number, state: { running: number; peak: number }) {
	return async () => {
		state.running += 1;
		state.peak = Math.max(state.peak, state.running);
		await new Promise((resolve) => setTimeout(resolve, 1));
		state.running -= 1;
		return value;
	};
}

describe("limiter", () => {
	it("gives back each task's own result, with the types kept", async () => {
		const run = limiter(2);
		const [text, number] = await Promise.all([
			run(async () => "a"),
			run(async () => 7),
		]);
		expect(text).toBe("a");
		expect(number).toBe(7);
	});

	it("never runs more tasks at once than the limit, however many wait", async () => {
		const state = { running: 0, peak: 0 };
		const run = limiter(3);
		const results = await Promise.all(
			[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => run(counted(n, state))),
		);
		expect(results).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
		expect(state.peak).toBe(3);
	});

	it("treats a limit below 1 as 1", async () => {
		const state = { running: 0, peak: 0 };
		const run = limiter(0);
		await Promise.all([run(counted(1, state)), run(counted(2, state))]);
		expect(state.peak).toBe(1);
	});

	it("frees the slot of a task that throws", async () => {
		const run = limiter(1);
		await expect(
			run(async () => {
				throw new Error("boom");
			}),
		).rejects.toThrow("boom");
		expect(await run(async () => "next")).toBe("next");
	});

	it("is shared: tasks started from separate calls count against the same limit", async () => {
		const state = { running: 0, peak: 0 };
		const run = limiter(2);
		const first = Promise.all([1, 2, 3].map((n) => run(counted(n, state))));
		const second = Promise.all([4, 5, 6].map((n) => run(counted(n, state))));
		await Promise.all([first, second]);
		expect(state.peak).toBe(2);
	});
});
