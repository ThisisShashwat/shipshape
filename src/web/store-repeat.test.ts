import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { createCheckStore } from "./store.ts";

// GitHub's answers hold for a minute (`Cache-Control: max-age=60`) and the browser's cache serves
// them for that long, so a check begun inside it can read the answers of the one before. The store
// says so (`repeated`); the clock here is moved by the test.

const hiper = {
	codeUrl: "https://github.com/pod4g/hiper",
	playableUrl: "https://www.npmjs.com/package/hiper",
};

async function storeWithClock() {
	const transport = await loadFixtures([
		fixtureFolder("pod4g__hiper"),
		pagesFolder,
		registriesFolder,
	]);
	let at = Date.parse("2026-12-12T12:00:00Z");
	const store = createCheckStore(transport, { now: () => new Date(at) });
	store.form.value = { ...store.form.value, ...hiper };
	return {
		store,
		wait: (seconds: number) => {
			at += seconds * 1000;
		},
	};
}

describe("a check repeated within a minute", () => {
	it("is not a repeat the first time", async () => {
		const { store } = await storeWithClock();
		expect(store.repeated.value).toBe(false);
		await store.run();
		expect(store.repeated.value).toBe(false);
	});

	it("is a repeat when the same project is checked again less than a minute after the last began", async () => {
		const { store, wait } = await storeWithClock();
		await store.run();
		wait(59);
		await store.run();
		expect(store.repeated.value).toBe(true);
	});

	it("is not a repeat after a minute, which is when GitHub's answers have run out", async () => {
		const { store, wait } = await storeWithClock();
		await store.run();
		wait(60);
		await store.run();
		expect(store.repeated.value).toBe(false);
	});

	it("counts from the last check that began, so a third check soon after the second is a repeat too", async () => {
		const { store, wait } = await storeWithClock();
		await store.run();
		wait(70);
		await store.run();
		expect(store.repeated.value).toBe(false);
		wait(10);
		await store.run();
		expect(store.repeated.value).toBe(true);
	});

	it("is not a repeat for another project, whatever was checked a moment ago", async () => {
		const { store, wait } = await storeWithClock();
		await store.run();
		store.form.value = {
			...store.form.value,
			codeUrl: "https://github.com/pod4g/other",
		};
		wait(5);
		await store.run();
		expect(store.repeated.value).toBe(false);
	});

	it("is cleared by showing a result that is already known, and by starting over", async () => {
		const { store, wait } = await storeWithClock();
		await store.run();
		wait(1);
		await store.run();
		expect(store.repeated.value).toBe(true);
		const done = store.state.value;
		if (done.status !== "done") throw new Error("the check did not finish");
		store.show(done.submission, { facts: done.facts, report: done.report });
		expect(store.repeated.value).toBe(false);

		wait(1);
		await store.run();
		expect(store.repeated.value).toBe(true);
		store.reset();
		expect(store.repeated.value).toBe(false);
		store.form.value = { ...store.form.value, ...hiper };
		await store.run();
		expect(store.repeated.value).toBe(false);
	});

	it("leaves the failure of a clock that breaks to the check, which reports it", async () => {
		const transport = await loadFixtures([fixtureFolder("pod4g__hiper")]);
		const store = createCheckStore(transport, {
			now: () => {
				throw new Error("the clock broke");
			},
		});
		store.form.value = { ...store.form.value, ...hiper };
		await store.run();
		expect(store.repeated.value).toBe(false);
		expect(store.state.value.status).toBe("failed");
	});
});
