import { describe, expect, it } from "vitest";
import { programs } from "../catalogue/programs/index.ts";
import { ownCopy } from "../catalogue/programs/test-packs.ts";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import type { ProgramPack } from "../model/program.ts";
import type { ProgramReport } from "../model/report.ts";
import { createApp } from "./app-state.ts";
import { loadPrograms } from "./programs.ts";
import { storageKey } from "./storage.ts";
import { memoryStorage } from "./test-render.tsx";
import { asBrowser } from "./test-support.ts";

// The person's own program packs in the app: chosen like a built-in program, checked the same way,
// and forgotten with everything else. The packs are copies of the built-in ones under other ids
// (synthetic), so the results of a copy and of its original can be compared rule by rule.

const clock = () => new Date("2026-12-12T12:00:00Z");
const builtIn = programs.map((pack) => pack.id);

async function appOver(storage = memoryStorage()) {
	const recorded = await loadFixtures([
		fixtureFolder("pod4g__hiper"),
		pagesFolder,
		registriesFolder,
	]);
	const app = createApp({
		storage: storage.store,
		now: clock,
		transport: () => asBrowser(recorded),
	});
	return { app, storage };
}

type App = Awaited<ReturnType<typeof appOver>>["app"];

/** Check the recorded command line tool with a program chosen; the program's part of the report. */
async function programReportOf(
	app: App,
	id: string,
): Promise<ProgramReport | undefined> {
	app.settings.setProgram(id);
	app.check.form.value = {
		...app.check.form.value,
		codeUrl: "https://github.com/pod4g/hiper",
		playableUrl: "https://www.npmjs.com/package/hiper",
	};
	await app.check.run();
	const state = app.check.state.value;
	if (state.status !== "done")
		throw new Error(`the check ended ${state.status}`);
	return state.report.program;
}

/** What a program's results say, without the ids, which carry the pack's own. */
const withoutIds = (report: ProgramReport | undefined) =>
	report && {
		name: report.name,
		page: report.page,
		counts: report.counts,
		results: report.results.map((result) => ({ ...result, ruleId: "" })),
	};

describe("a pack the person made, chosen as a program", () => {
	for (const pack of programs) {
		it(`${pack.id}: gives the same results as the pack built in`, async () => {
			await loadPrograms();
			const builtInReport = await programReportOf(
				(await appOver()).app,
				pack.id,
			);

			const { app } = await appOver();
			const store = await app.packs.load();
			expect(store.save(ownCopy(pack), builtIn).ok).toBe(true);
			const mine = await programReportOf(app, `my${pack.id}`);

			expect(mine?.id).toBe(`my${pack.id}`);
			expect(withoutIds(mine)).toEqual(withoutIds(builtInReport));
			expect(mine?.results.length).toBe(pack.rules.length);
		});
	}

	it("is in the choice only once its code has loaded and read what was kept", async () => {
		const first = await appOver();
		const store = await first.app.packs.load();
		store.save(ownCopy(programs[0] as (typeof programs)[number]), builtIn);

		const second = await appOver(first.storage);
		expect(second.app.hasSavedPacks).toBe(true);
		expect(second.app.customPacks.value).toEqual([]);
		await second.app.packs.load();
		expect(second.app.customPacks.value.map((pack) => pack.id)).toEqual([
			"myhackcraft",
		]);
	});

	it("is waited for by a check when it was the program chosen on the last visit", async () => {
		const first = await appOver();
		await loadPrograms();
		const store = await first.app.packs.load();
		store.save(ownCopy(programs[4] as (typeof programs)[number]), builtIn);
		first.app.settings.setProgram("myspud");

		// A new visit: the pack store has not been asked for, and the check is the first to need it.
		const second = await appOver(first.storage);
		expect(second.app.packs.loaded()).toBeUndefined();
		second.app.check.form.value = {
			...second.app.check.form.value,
			codeUrl: "https://github.com/pod4g/hiper",
		};
		await second.app.check.run();
		const state = second.app.check.state.value;
		expect(state.status === "done" && state.report.program?.id).toBe("myspud");
	});

	it("is judged again on the check on view when it is edited, without a new check", async () => {
		const { app } = await appOver();
		await loadPrograms();
		const store = await app.packs.load();
		const original = ownCopy(programs[4] as (typeof programs)[number]);
		store.save(original, builtIn);
		const before = await programReportOf(app, "myspud");
		expect(before?.results.length).toBe(original.rules.length);
		expect(original.rules.length).toBeGreaterThan(1);

		// The same pack, with its first rule only: saving it as an edit replaces the pack in the list.
		expect(
			store.save(
				{ ...original, rules: original.rules.slice(0, 1) },
				builtIn,
				original.id,
			).ok,
		).toBe(true);
		const state = app.check.state.value;
		expect(
			state.status === "done" && state.report.program?.results.length,
		).toBe(1);
	});

	it("is judged again when it is removed, and what it said goes from the check on view", async () => {
		const { app } = await appOver();
		await loadPrograms();
		const store = await app.packs.load();
		store.save(ownCopy(programs[4] as (typeof programs)[number]), builtIn);
		expect((await programReportOf(app, "myspud"))?.id).toBe("myspud");
		store.remove("myspud");
		const state = app.check.state.value;
		expect(state.status === "done" && state.report.program).toBeUndefined();
	});

	it("is checked without its rules when it was removed, and the check says nothing is wrong", async () => {
		const { app } = await appOver();
		await loadPrograms();
		const store = await app.packs.load();
		store.save(ownCopy(programs[4] as (typeof programs)[number]), builtIn);
		expect((await programReportOf(app, "myspud"))?.id).toBe("myspud");
		store.remove("myspud");
		expect(await programReportOf(app, "myspud")).toBeUndefined();
	});

	// A pack of one rule that asks for a file (synthetic): the recorded tool has a package.json and no file of the other name.
	const filePack = (glob: string): ProgramPack => ({
		id: "mini",
		name: "Mini",
		page: "https://example.org/mini",
		readOn: "2026-12-12",
		rules: [
			{
				id: "PROG-MINI-1",
				title: "A file is there",
				level: "required",
				appliesTo: "all",
				predicate: { kind: "filesPresent", globs: [glob] },
				fix: "Add the file the program asks for to your repository.",
				says: "The repository has the file.",
			},
		],
	});
	const rowsOf =
		"Code URL,Playable URL\nhttps://github.com/pod4g/hiper,https://www.npmjs.com/package/hiper\n";
	const failedOf = (queue: Awaited<ReturnType<App["queue"]["load"]>>) =>
		Object.values(queue.summaries.value).map((summary) => summary.failed);

	/** The recorded tool in the Queue, checked with a pack of one rule that fails it. */
	async function queuedWithFailingPack() {
		const { app } = await appOver();
		await loadPrograms();
		const store = await app.packs.load();
		expect(store.save(filePack("no-such-file.txt"), builtIn).ok).toBe(true);
		app.settings.setProgram("mini");
		const queue = await app.queue.load();
		queue.read(rowsOf);
		queue.accept();
		await queue.start();
		return { store, queue, failed: failedOf(queue)[0] as number };
	}

	it("is judged again in the Queue's rows when it is edited, from the facts they hold", async () => {
		const { store, queue, failed } = await queuedWithFailingPack();
		expect(store.save(filePack("package.json"), builtIn, "mini").ok).toBe(true);
		expect(failedOf(queue)).toEqual([failed - 1]);
	});

	it("is judged again in the Queue's rows when it is removed", async () => {
		const { store, queue, failed } = await queuedWithFailingPack();
		store.remove("mini");
		expect(failedOf(queue)).toEqual([failed - 1]);
	});

	it("drops the summaries kept from an earlier visit when the pack is edited, and not when it only arrives", async () => {
		const first = await appOver();
		await loadPrograms();
		const store = await first.app.packs.load();
		store.save(filePack("no-such-file.txt"), builtIn);
		first.app.settings.setProgram("mini");
		const queue = await first.app.queue.load();
		queue.read(rowsOf);
		queue.accept();
		await queue.start();

		const second = await appOver(first.storage);
		const kept = await second.app.queue.load();
		expect(failedOf(kept)).toHaveLength(1);
		const store2 = await second.app.packs.load();
		expect(failedOf(kept)).toHaveLength(1);
		store2.save(filePack("package.json"), builtIn, "mini");
		expect(failedOf(kept)).toEqual([]);
	});

	it("is forgotten with everything else: memory and storage", async () => {
		const { app, storage } = await appOver();
		const store = await app.packs.load();
		store.save(ownCopy(programs[0] as (typeof programs)[number]), builtIn);
		expect(storage.values.get(storageKey)).toContain("myhackcraft");

		app.clearEverything();
		expect(app.customPacks.value).toEqual([]);
		expect(storage.values.has(storageKey)).toBe(false);
		await app.packs.load();
		expect(app.customPacks.value).toEqual([]);
	});

	it("is not in the exported file of answers and the theme", async () => {
		const { app } = await appOver();
		const store = await app.packs.load();
		store.save(ownCopy(programs[0] as (typeof programs)[number]), builtIn);
		expect(app.exportData()).not.toContain("myhackcraft");
	});
});
