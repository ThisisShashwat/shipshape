import { signal } from "@preact/signals";
import { beforeAll, describe, expect, it } from "vitest";
import type { FixtureTransport } from "../fetch/fixture.ts";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { loadPrograms } from "./programs.ts";
import { createQueueStore } from "./queue-store.ts";
import { createSettings } from "./settings.ts";
import {
	createPersistence,
	defaultSaved,
	exportSaved,
	type KeyValueStore,
	parseSaved,
	storageKey,
} from "./storage.ts";
import { createCheckStore } from "./store.ts";

// The program choice in the stores: kept, passed to the checks, and judged again on the facts of a
// check already made, with no new request. Over recorded repositories.

const clock = () => new Date("2026-12-12T12:00:00Z");

beforeAll(async () => {
	await loadPrograms();
});

function memoryStorage() {
	const values = new Map<string, string>();
	const store: KeyValueStore = {
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => void values.set(key, value),
		removeItem: (key) => void values.delete(key),
	};
	return { store, values };
}

const snake = "https://github.com/ramazancetinkaya/snake-game";
const tuido = "https://github.com/SydX-pages/tuido";

const recorded = () =>
	loadFixtures([
		fixtureFolder("ramazancetinkaya__snake-game"),
		fixtureFolder("SydX-pages__tuido"),
		pagesFolder,
		registriesFolder,
	]);

describe("the program kept in storage", () => {
	it("keeps the id of a program, and drops anything that is not the shape of one", () => {
		const read = (program: unknown) =>
			parseSaved(JSON.stringify({ program })).program;
		expect(read("macondo")).toBe("macondo");
		expect(read("spud2")).toBe("spud2");
		expect(read("")).toBe("");
		expect(read("Macondo")).toBe("");
		expect(read("two words")).toBe("");
		expect(read("a".repeat(33))).toBe("");
		expect(read(7)).toBe("");
		expect(read(undefined)).toBe("");
		expect(parseSaved(null).program).toBe("");
	});

	it("keeps the program a queue's summaries were worked out for", () => {
		const text = (program: unknown) =>
			JSON.stringify({ queue: { rows: [], results: {}, program } });
		expect(parseSaved(text("spud")).queue.program).toBe("spud");
		expect(parseSaved(text("Not valid")).queue).not.toHaveProperty("program");
	});

	it("is written when it is chosen, and forgotten with the rest", () => {
		const { store, values } = memoryStorage();
		const persistence = createPersistence(store);
		const settings = createSettings(persistence, persistence.load());
		expect(settings.program.value).toBe("");
		settings.setProgram("horizons");
		expect(JSON.parse(values.get(storageKey) ?? "{}").program).toBe("horizons");
		expect(createSettings(persistence, persistence.load()).program.value).toBe(
			"horizons",
		);
		settings.reset();
		expect(settings.program.value).toBe("");
	});

	it("is not part of an exported file: that holds the theme and the answers only", () => {
		const file = exportSaved({ ...defaultSaved, program: "horizons" });
		expect(file).not.toContain("horizons");
		expect(file).not.toContain("program");
	});
});

describe("the check store with a program", () => {
	async function made(program = "") {
		const transport = await recorded();
		const chosen = signal(program);
		const check = createCheckStore(transport, { now: clock, program: chosen });
		check.form.value = { ...check.form.value, codeUrl: snake };
		return { check, chosen, transport };
	}

	it("checks the project against the chosen program, and puts its rules apart from the universal ones", async () => {
		const { check } = await made("spud");
		await check.run();
		const state = check.state.value;
		if (state.status !== "done") throw new Error(JSON.stringify(state));
		expect(state.report.program?.id).toBe("spud");
		expect(state.report.results.some((r) => r.ruleId.startsWith("PROG-"))).toBe(
			false,
		);
		expect(
			state.report.program?.results.find((r) => r.ruleId === "PROG-SPUD-4")
				?.status,
		).toBe("fail");
		expect(state.report.verdict).toBe("needs-changes");
	});

	it("checks with the universal rules alone when no program is chosen", async () => {
		const { check } = await made();
		await check.run();
		const state = check.state.value;
		expect(state.status === "done" && state.report.program).toBeUndefined();
	});

	it("judges the check on view again when the program changes, and asks nothing of any site", async () => {
		const { check, chosen, transport } = await made("spud");
		await check.run();
		const asked = transport.requested.length;
		chosen.value = "macondo";
		const second = check.state.value;
		expect(second.status === "done" && second.report.program?.id).toBe(
			"macondo",
		);
		chosen.value = "";
		const none = check.state.value;
		expect(none.status === "done" && none.report.program).toBeUndefined();
		chosen.value = "polygon";
		const third = check.state.value;
		expect(third.status === "done" && third.report.program?.name).toBe(
			"Polygon",
		);
		expect(transport.requested).toHaveLength(asked);
	});

	it("reads an id no program has as no program", async () => {
		const { check } = await made("not-a-program");
		await check.run();
		const state = check.state.value;
		expect(state.status).toBe("done");
		expect(state.status === "done" && state.report.program).toBeUndefined();
	});

	it("keeps the answers when the program changes", async () => {
		const { check, chosen } = await made("spud");
		await check.run();
		check.answer("CODE-FULL", "yes");
		chosen.value = "macondo";
		const state = check.state.value;
		const row =
			state.status === "done"
				? state.report.results.find((r) => r.ruleId === "CODE-FULL")
				: undefined;
		expect(row?.answer).toBe("yes");
	});
});

describe("the queue store with a program", () => {
	function queueOf(
		transport: FixtureTransport,
		program: string,
		saved?: ReturnType<ReturnType<typeof createPersistence>["load"]>,
		storage = memoryStorage(),
	) {
		const persistence = createPersistence(storage.store);
		const loaded = saved ?? persistence.load();
		const chosen = signal(program);
		const check = createCheckStore(transport, {
			now: clock,
			persistence,
			saved: loaded,
			program: chosen,
		});
		const queue = createQueueStore(transport, {
			now: clock,
			persistence,
			saved: loaded.queue,
			answers: check.answers,
			check,
			program: chosen,
		});
		return { queue, check, chosen, persistence, ...storage };
	}

	const csv = `Code URL\n${snake}\n${tuido}\n`;

	async function checked(program: string) {
		const transport = await recorded();
		const made = queueOf(transport, program);
		made.queue.read(csv);
		made.queue.accept();
		await made.queue.start();
		return { ...made, transport };
	}

	it("counts the program's failures with the findings of a row, so a row never needs changes with nothing failed", async () => {
		const withSpud = await checked("spud");
		const without = await checked("");
		const key = (id: number) => String(id);
		const summaryOf = (queue: typeof withSpud.queue, row: number) =>
			queue.summaries.value[key(row)];
		const spud = summaryOf(withSpud.queue, 1);
		const none = summaryOf(without.queue, 1);
		expect(spud?.verdict).toBe("needs-changes");
		expect((spud?.failed ?? 0) - (none?.failed ?? 0)).toBeGreaterThan(0);
	});

	it("judges the rows read again when the program changes, and asks nothing of any site", async () => {
		const { queue, chosen, transport } = await checked("");
		const before = queue.summaries.value["1"];
		const asked = transport.requested.length;
		chosen.value = "spud";
		const after = queue.summaries.value["1"];
		expect(after?.failed).toBeGreaterThan(before?.failed ?? 0);
		chosen.value = "";
		expect(queue.summaries.value["1"]).toEqual(before);
		expect(transport.requested).toHaveLength(asked);
	});

	it("writes down which program the summaries are for", async () => {
		const { values } = await checked("spud");
		expect(JSON.parse(values.get(storageKey) ?? "{}").queue.program).toBe(
			"spud",
		);
		const plain = await checked("");
		expect(
			JSON.parse(plain.values.get(storageKey) ?? "{}").queue,
		).not.toHaveProperty("program");
	});

	it("keeps the summaries of an earlier visit only for the program they were made for", async () => {
		const first = await checked("spud");
		const saved = createPersistence(first.store).load();
		expect(saved.queue.program).toBe("spud");
		const same = queueOf(await recorded(), "spud", saved);
		expect(Object.keys(same.queue.summaries.value)).toEqual(["1", "2"]);
		const other = queueOf(await recorded(), "macondo", saved);
		expect(other.queue.summaries.value).toEqual({});
		const none = queueOf(await recorded(), "", saved);
		expect(none.queue.summaries.value).toEqual({});
	});

	it("drops the summaries of an earlier visit when the program is changed in this one", async () => {
		const first = await checked("spud");
		const saved = createPersistence(first.store).load();
		const again = queueOf(await recorded(), "spud", saved);
		expect(Object.keys(again.queue.summaries.value)).toHaveLength(2);
		again.chosen.value = "macondo";
		expect(again.queue.summaries.value).toEqual({});
	});

	it("checks the rows with the program a run starts with", async () => {
		const transport = await recorded();
		const made = queueOf(transport, "spud");
		made.queue.read(csv);
		made.queue.accept();
		await made.queue.start();
		made.queue.open(1);
		const state = made.check.state.value;
		expect(state.status === "done" && state.report.program?.id).toBe("spud");
	});
});
