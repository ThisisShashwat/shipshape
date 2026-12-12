import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { createCheckStore } from "./store.ts";

const clock = () => new Date("2026-12-12T12:00:00Z");

async function recordedTransport() {
	return loadFixtures([
		fixtureFolder("pod4g__hiper"),
		pagesFolder,
		registriesFolder,
	]);
}

describe("createCheckStore", () => {
	it("starts idle with an empty form", async () => {
		const store = createCheckStore(await recordedTransport());
		expect(store.state.value).toEqual({ status: "idle" });
		expect(store.form.value.codeUrl).toBe("");
	});

	it("runs the form: running while it works, done with the report after", async () => {
		const store = createCheckStore(await recordedTransport(), clock);
		store.form.value = {
			...store.form.value,
			codeUrl: "https://github.com/pod4g/hiper",
			playableUrl: "https://www.npmjs.com/package/hiper",
		};
		const seen: string[] = [];
		store.state.subscribe((state) => seen.push(state.status));
		await store.run();
		expect(seen).toEqual(["idle", "running", "done"]);
		const state = store.state.value;
		expect(state.status === "done" && state.report.submission.codeUrl).toBe(
			"https://github.com/pod4g/hiper",
		);
	});

	it("does not start a second check while one is running", async () => {
		const transport = await recordedTransport();
		const store = createCheckStore(transport, clock);
		store.form.value = {
			...store.form.value,
			codeUrl: "https://github.com/pod4g/hiper",
		};
		await Promise.all([store.run(), store.run()]);
		// One check asks GitHub for at most seven things and the fixture has them once each.
		const repoRequests = transport.requested.filter((url) =>
			url.endsWith("/repos/pod4g/hiper"),
		);
		expect(repoRequests).toHaveLength(1);
	});

	it("checks again with what is in the form now", async () => {
		const store = createCheckStore(await recordedTransport(), clock);
		store.form.value = {
			...store.form.value,
			codeUrl: "https://github.com/pod4g/hiper",
		};
		await store.run();
		store.form.value = { ...store.form.value, type: "cli" };
		await store.run();
		const state = store.state.value;
		expect(state.status === "done" && state.report.types).toMatchObject({
			chosen: ["cli"],
			overridden: true,
		});
	});
});
