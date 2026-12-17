// A program chosen after the check whose rules read the HTML pages: the check on view goes on and
// reads them, keeping everything else it read. Over a recorded plain HTML, CSS and JavaScript project
// (ramazancetinkaya/snake-game, whose page holds CSS and a script).
import { signal } from "@preact/signals";
import { describe, expect, it, vi } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { loadPrograms } from "./programs.ts";
import { createCheckStore } from "./store.ts";

const clock = () => new Date("2026-12-12T12:00:00Z");

async function snakeStore(chosen = "") {
	const transport = await loadFixtures([
		fixtureFolder("ramazancetinkaya__snake-game"),
		pagesFolder,
		registriesFolder,
	]);
	const program = signal(chosen);
	const store = createCheckStore(transport, { now: clock, program });
	store.form.value = {
		...store.form.value,
		codeUrl: "https://github.com/ramazancetinkaya/snake-game",
	};
	return { store, transport, program };
}

type Store = Awaited<ReturnType<typeof snakeStore>>["store"];

const resultOf = (store: Store, id: string) => {
	const state = store.state.value;
	if (state.status !== "done") throw new Error("the check is not finished");
	return [
		...state.report.results,
		...(state.report.program?.results ?? []),
	].find((result) => result.ruleId === id);
};

const settled = (store: Store) =>
	vi.waitFor(() => expect(store.state.value.status).toBe("done"));

const apiRequests = (urls: string[]) =>
	urls.filter((url) => url.startsWith("https://api.github.com/"));

describe("a program chosen after the check, whose rules read the pages", () => {
	it("reads the pages and judges the rule on them, with no GitHub request and nothing else read again", async () => {
		await loadPrograms();
		const { store, transport, program } = await snakeStore();
		await store.run();
		expect(resultOf(store, "PROG-FLAVORLESS-3")).toBeUndefined();
		const asked = transport.requested.length;

		program.value = "flavorless";
		expect(store.state.value.status).toBe("running");
		await settled(store);

		const result = resultOf(store, "PROG-FLAVORLESS-3");
		expect(result?.status).toBe("fail");
		expect(result?.summary).toContain("index.html holds CSS");
		const added = transport.requested.slice(asked);
		expect(apiRequests(added)).toEqual([]);
		expect(added.some((url) => url.endsWith("/index.html"))).toBe(true);
	});

	it("keeps the answers and the rest of the report", async () => {
		await loadPrograms();
		const { store, program } = await snakeStore();
		await store.run();
		store.answer("CODE-FULL", "yes");
		program.value = "boba";
		await settled(store);
		expect(resultOf(store, "CODE-FULL")).toMatchObject({
			status: "pass",
			answer: "yes",
		});
		expect(resultOf(store, "PROG-BOBA-6")?.status).toBe("fail");
		expect(resultOf(store, "README-PRESENT")).toBeDefined();
	});

	it("reads nothing for a program whose rules need no more than the check read", async () => {
		await loadPrograms();
		const { store, transport, program } = await snakeStore();
		await store.run();
		const asked = transport.requested.length;
		program.value = "spud";
		expect(store.state.value.status).toBe("done");
		expect(resultOf(store, "PROG-SPUD-1")).toBeDefined();
		expect(transport.requested).toHaveLength(asked);
	});

	it("reads the pages once: choosing the program again, or another that reads them, asks nothing more", async () => {
		await loadPrograms();
		const { store, transport, program } = await snakeStore();
		await store.run();
		program.value = "flavorless";
		await settled(store);
		const asked = transport.requested.length;
		program.value = "boba";
		expect(store.state.value.status).toBe("done");
		expect(resultOf(store, "PROG-BOBA-6")?.status).toBe("fail");
		program.value = "flavorless";
		expect(resultOf(store, "PROG-FLAVORLESS-3")?.status).toBe("fail");
		expect(transport.requested).toHaveLength(asked);
	});

	it("judges a program chosen while the pages are being read once they are", async () => {
		await loadPrograms();
		const { store, program } = await snakeStore();
		await store.run();
		program.value = "flavorless";
		expect(store.state.value.status).toBe("running");
		program.value = "spud";
		await settled(store);
		await vi.waitFor(() =>
			expect(resultOf(store, "PROG-SPUD-1")).toBeDefined(),
		);
		expect(resultOf(store, "PROG-FLAVORLESS-3")).toBeUndefined();
	});

	it("reads the pages of a result that is shown from elsewhere, when the program chosen reads them", async () => {
		await loadPrograms();
		const first = await snakeStore();
		await first.store.run();
		const done = first.store.state.value;
		if (done.status !== "done") throw new Error("the check did not finish");

		const second = await snakeStore("flavorless");
		second.store.show(done.submission, {
			facts: done.facts,
			report: done.report,
		});
		expect(second.store.state.value.status).toBe("running");
		await settled(second.store);
		expect(resultOf(second.store, "PROG-FLAVORLESS-3")?.status).toBe("fail");
	});

	it("does not start a check when none is on view", async () => {
		await loadPrograms();
		const { store, transport, program } = await snakeStore();
		program.value = "flavorless";
		expect(store.state.value).toEqual({ status: "idle" });
		expect(transport.requested).toHaveLength(0);
	});
});
