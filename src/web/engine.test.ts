import { describe, expect, it } from "vitest";
import {
	type Engine,
	EngineLoadError,
	loadEngine,
	onceLoaded,
} from "./engine.ts";

// A stand-in for the engine: the loader never looks inside it. Synthetic.
const standIn = { name: "engine" } as unknown as Engine;

describe("onceLoaded", () => {
	it("loads once, however many ask, and then remembers the engine", async () => {
		let loads = 0;
		const once = onceLoaded(async () => {
			loads += 1;
			return standIn;
		});
		expect(once.loaded()).toBeUndefined();
		const [first, second] = await Promise.all([once.load(), once.load()]);
		expect(first).toBe(standIn);
		expect(second).toBe(standIn);
		expect(await once.load()).toBe(standIn);
		expect(once.loaded()).toBe(standIn);
		expect(loads).toBe(1);
	});

	it("forgets a failed load, says so with the cause, and the next ask tries again", async () => {
		let loads = 0;
		const once = onceLoaded(async () => {
			loads += 1;
			if (loads === 1) throw new Error("offline");
			return standIn;
		});
		const failure = await once.load().catch((error: unknown) => error);
		expect(failure).toBeInstanceOf(EngineLoadError);
		expect((failure as EngineLoadError).cause).toEqual(new Error("offline"));
		expect(once.loaded()).toBeUndefined();
		expect(await once.load()).toBe(standIn);
		expect(loads).toBe(2);
	});
});

describe("the app's engine", () => {
	it("holds the three entry points the pages use", async () => {
		const engine = await loadEngine();
		expect(typeof engine.checkSubmission).toBe("function");
		expect(typeof engine.buildReport).toBe("function");
		expect(typeof engine.runBatch).toBe("function");
	});
});
