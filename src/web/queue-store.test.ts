import { effect, signal } from "@preact/signals";
import { describe, expect, it } from "vitest";
import { repositoryAnswers } from "../engine/test-repositories.ts";
import { FixtureTransport } from "../fetch/fixture.ts";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { submissionKey } from "./check-run.ts";
import { createQueueStore } from "./queue-store.ts";
import {
	createPersistence,
	type KeyValueStore,
	maxQueueRows,
	storageKey,
} from "./storage.ts";
import { createCheckStore } from "./store.ts";
import { holdFirstRequest, untilNotRunning } from "./test-support.ts";

const clock = () => new Date("2026-12-12T12:00:00Z");

function memoryStorage() {
	const values = new Map<string, string>();
	const store: KeyValueStore = {
		getItem: (key) => values.get(key) ?? null,
		setItem: (key, value) => void values.set(key, value),
		removeItem: (key) => void values.delete(key),
	};
	return { store, values };
}

/** A queue store (with its check store) over a transport, and a memory store behind its persistence. */
function setup(
	transport: FixtureTransport,
	storage = memoryStorage(),
	saved?: ReturnType<ReturnType<typeof createPersistence>["load"]>,
) {
	const persistence = createPersistence(storage.store);
	const loaded = saved ?? persistence.load();
	const check = createCheckStore(transport, {
		now: clock,
		persistence,
		saved: loaded,
	});
	const queue = createQueueStore(transport, {
		now: clock,
		persistence,
		saved: loaded.queue,
		answers: check.answers,
		check,
	});
	return { queue, check, persistence, ...storage };
}

// Three recorded repositories, read through one transport.
const recordedRows = [
	"https://github.com/pod4g/hiper",
	"https://github.com/ramazancetinkaya/snake-game",
	"https://github.com/SydX-pages/tuido",
];

const recordedTransport = () =>
	loadFixtures([
		fixtureFolder("pod4g__hiper"),
		fixtureFolder("ramazancetinkaya__snake-game"),
		fixtureFolder("SydX-pages__tuido"),
		pagesFolder,
		registriesFolder,
	]);

const csvOf = (urls: readonly string[]) =>
	[
		"Name,Email,Code URL,Playable URL",
		...urls.map(
			(url, index) => `Person ${index},person${index}@example.test,${url},`,
		),
	].join("\n");

async function recordedQueue() {
	const transport = await recordedTransport();
	const made = setup(transport);
	made.queue.read(csvOf(recordedRows));
	made.queue.accept();
	return { ...made, transport };
}

describe("reading rows", () => {
	it("shows what the text holds and drops the columns it does not read, keeping nothing yet", async () => {
		const { queue, values } = setup(await recordedTransport());
		queue.read(csvOf(recordedRows));
		const preview = queue.preview.value;
		if (!preview?.ok) throw new Error("the text was not read");
		expect(preview.imported.rows).toHaveLength(3);
		expect(preview.imported.ignoredColumns).toBe(2);
		expect(JSON.stringify(preview)).not.toContain("example.test");
		expect(JSON.stringify(preview)).not.toContain("Person 0");
		expect(queue.rows.value).toEqual([]);
		expect(values.size).toBe(0);
	});

	it("says why a text cannot be read, and lists the rows that cannot be used", async () => {
		const { queue } = setup(await recordedTransport());
		queue.read("Name,Email\nA,a@example.test");
		expect(queue.preview.value).toMatchObject({ ok: false });
		queue.read("Code URL\nhttps://github.com/pod4g/hiper\n\n,\n");
		const preview = queue.preview.value;
		expect(preview?.ok && preview.imported.rows).toHaveLength(1);
		queue.read(
			"Code URL,Playable URL\n,https://a.example.test/\nhttps://github.com/pod4g/hiper,",
		);
		const withProblem = queue.preview.value;
		expect(withProblem?.ok && withProblem.imported.problems).toEqual([
			{ row: 1, message: "Row 1 has no Code URL." },
		]);
	});

	it("makes the previewed rows the queue, and keeps them without the personal columns", async () => {
		const { queue, values } = setup(await recordedTransport());
		queue.read(csvOf(recordedRows));
		queue.accept();
		expect(queue.rows.value.map((row) => row.submission.codeUrl)).toEqual(
			recordedRows,
		);
		expect(queue.preview.value).toBeUndefined();
		const stored = values.get(storageKey) ?? "";
		expect(stored).toContain("pod4g/hiper");
		expect(stored).not.toContain("example.test");
		expect(stored).not.toContain("Person");
	});

	it("does nothing when asked to accept nothing, and can drop a preview", async () => {
		const { queue } = setup(await recordedTransport());
		queue.accept();
		expect(queue.rows.value).toEqual([]);
		queue.read(csvOf(recordedRows));
		queue.discardPreview();
		expect(queue.preview.value).toBeUndefined();
	});

	it("uses no more than the most rows allowed, and says so", async () => {
		const { queue } = setup(await recordedTransport());
		const urls = Array.from(
			{ length: maxQueueRows + 3 },
			(_, index) => `https://github.com/o/r${index}`,
		);
		queue.read(csvOf(urls));
		const preview = queue.preview.value;
		expect(preview?.ok && preview.truncated).toBe(true);
		queue.accept();
		expect(queue.rows.value).toHaveLength(maxQueueRows);
	});
});

describe("running the queue", () => {
	it("checks the rows one after another and gives each a summary", async () => {
		const { queue } = await recordedQueue();
		expect(queue.run.value).toEqual({ status: "idle" });
		await queue.start();
		expect(queue.run.value).toEqual({ status: "finished" });
		expect(Object.keys(queue.summaries.value)).toEqual(["1", "2", "3"]);
		for (const row of queue.view.value) {
			expect(row.summary?.verdict).toBeDefined();
		}
	});

	it("does not run an empty queue", async () => {
		const { queue } = setup(await recordedTransport());
		await queue.start();
		expect(queue.run.value).toEqual({ status: "idle" });
	});

	it("estimates the requests the rows not checked yet need", async () => {
		const { queue } = await recordedQueue();
		const before = queue.requestsNeeded.value;
		expect(before).toBeGreaterThanOrEqual(3 * 7);
		await queue.start();
		expect(queue.requestsNeeded.value).toBe(0);
	});

	it("pauses before the next row when asked, keeps the rows done and goes on", async () => {
		const { queue, transport } = await recordedQueue();
		const { firstAsked, release } = holdFirstRequest(transport);
		const running = queue.start();
		// Pause is pressed while the first row is being checked: that row is finished, the next is not begun.
		await firstAsked;
		queue.pause();
		release();
		await running;
		expect(queue.run.value).toEqual({ status: "paused" });
		expect(Object.keys(queue.summaries.value)).toEqual(["1"]);
		expect(transport.requested.some((url) => url.includes("snake-game"))).toBe(
			false,
		);

		await queue.resume();
		expect(queue.run.value).toEqual({ status: "finished" });
		expect(Object.keys(queue.summaries.value)).toEqual(["1", "2", "3"]);
	});

	it("does not start a second run while one is going", async () => {
		const { queue, transport } = await recordedQueue();
		await Promise.all([queue.start(), queue.start()]);
		const asked = transport.requested.filter((url) =>
			url.endsWith("/repos/pod4g/hiper"),
		);
		expect(asked).toHaveLength(1);
	});

	it("checks every row again on restart", async () => {
		const { queue, transport } = await recordedQueue();
		await queue.start();
		const first = transport.requested.length;
		await queue.restart();
		expect(queue.run.value).toEqual({ status: "finished" });
		expect(transport.requested.length).toBeGreaterThan(first);
	});

	it("says what went wrong when something unforeseen breaks", async () => {
		const transport = await recordedTransport();
		const persistence = createPersistence(undefined);
		const check = createCheckStore(transport, { now: clock, persistence });
		const queue = createQueueStore(transport, {
			now: () => {
				throw new Error("the clock broke");
			},
			persistence,
			answers: check.answers,
			check,
		});
		queue.read(csvOf(recordedRows));
		queue.accept();
		await queue.start();
		expect(queue.run.value).toEqual({
			status: "failed",
			message: "the clock broke",
		});
	});
});

describe("the rate limit", () => {
	// Two synthetic repositories: GitHub says 3 requests are left after the first, 4900 after the second.
	const limitedTransport = () =>
		FixtureTransport.fromRecordings([
			...repositoryAnswers("a", 3),
			...repositoryAnswers("b", 4900),
		]);

	const queueOverLimit = () => {
		const transport = limitedTransport();
		const made = setup(transport);
		made.queue.read("Code URL\nhttps://github.com/o/a\nhttps://github.com/o/b");
		made.queue.accept();
		return { ...made, transport };
	};

	it("stops cleanly before a row the limit cannot cover, says when it resets, and keeps the rows done", async () => {
		const { queue, transport } = queueOverLimit();
		await queue.start();
		expect(queue.run.value).toEqual({
			status: "limited",
			why: { reason: "rate-limited", resetAt: "2026-12-12T13:00:00.000Z" },
		});
		expect(Object.keys(queue.summaries.value)).toEqual(["1"]);
		expect(transport.requested.some((url) => url.includes("/o/b"))).toBe(false);
		const [one, two] = queue.view.value;
		expect(one?.summary).toBeDefined();
		expect(two?.summary).toBeUndefined();
	});

	it("goes on from where it stopped, asking GitHub at once, reading only the rest", async () => {
		const { queue, transport } = queueOverLimit();
		await queue.start();
		const before = transport.requested.length;
		await queue.resume();
		expect(queue.run.value).toEqual({ status: "finished" });
		expect(Object.keys(queue.summaries.value)).toEqual(["1", "2"]);
		const after = transport.requested.slice(before);
		expect(after.length).toBeGreaterThan(0);
		expect(after.every((url) => url.includes("/o/b"))).toBe(true);
	});
});

describe("opening a row", () => {
	it("shows the row's result in the check view with nothing asked again", async () => {
		const { queue, check, transport } = await recordedQueue();
		await queue.start();
		const asked = transport.requested.length;
		const opened = queue.open(2);
		expect(opened?.codeUrl).toBe(recordedRows[1]);
		expect(check.form.value.codeUrl).toBe(recordedRows[1]);
		const state = check.state.value;
		expect(state.status === "done" && state.submission.codeUrl).toBe(
			recordedRows[1],
		);
		expect(transport.requested).toHaveLength(asked);
	});

	it("checks the row when this visit has no result for it", async () => {
		const { queue, check, transport } = await recordedQueue();
		const opened = queue.open(1);
		expect(opened?.codeUrl).toBe(recordedRows[0]);
		expect(check.state.value.status).toBe("running");
		await untilNotRunning(check.state);
		expect(check.state.value.status).toBe("done");
		expect(transport.requested.length).toBeGreaterThan(0);
	});

	it("opens nothing for a row that is not in the queue", async () => {
		const { queue, check } = await recordedQueue();
		expect(queue.open(99)).toBeUndefined();
		expect(check.state.value).toEqual({ status: "idle" });
	});
});

describe("filtering and sorting", () => {
	it("shows the rows in view by the filter and the sort", async () => {
		const { queue } = await recordedQueue();
		await queue.start();
		expect(queue.view.value).toHaveLength(3);
		queue.filter.value = "unchecked";
		expect(queue.view.value).toHaveLength(0);
		queue.filter.value = "all";
		queue.sort.value = "waiting";
		const waiting = queue.view.value.map((row) => row.summary?.waiting ?? 0);
		expect(waiting).toEqual([...waiting].sort((a, b) => b - a));
	});

	it("counts the questions still waiting with the answers kept applied", async () => {
		const transport = await recordedTransport();
		const persistence = createPersistence(undefined);
		const check = createCheckStore(transport, { now: clock, persistence });
		const answers = signal(check.answers.value);
		const queue = createQueueStore(transport, {
			now: clock,
			persistence,
			answers,
			check,
		});
		queue.read(csvOf(recordedRows.slice(0, 1)));
		queue.accept();
		await queue.start();
		const before = queue.summaries.value["1"]?.waiting ?? 0;
		expect(before).toBeGreaterThan(0);
		const key = "github.com/pod4g/hiper||";
		answers.value = { [key]: { "CODE-FULL": "yes", "HIST-STORY": "yes" } };
		expect(queue.summaries.value["1"]?.waiting).toBe(before - 2);
	});

	it("works out the summary of a row once: rows arriving and answers about other projects leave it alone, its own answers change it", async () => {
		const transport = await recordedTransport();
		const persistence = createPersistence(undefined);
		const check = createCheckStore(transport, { now: clock, persistence });
		const answers = signal(check.answers.value);
		const queue = createQueueStore(transport, {
			now: clock,
			persistence,
			answers,
			check,
		});
		queue.read(csvOf(recordedRows));
		queue.accept();
		const [first, second] = queue.rows.value.map((row) =>
			submissionKey(row.submission),
		);
		if (!first || !second) throw new Error("the queue has fewer than two rows");

		// The table is worked out again as each row arrives; row 1's summary must be the one object.
		const seen = new Set<unknown>();
		const stop = effect(() => {
			const summary = queue.summaries.value["1"];
			if (summary) seen.add(summary);
		});
		await queue.start();
		expect(seen.size).toBe(1);
		const built = queue.summaries.value["1"];

		answers.value = { [second]: { "CODE-FULL": "yes" } };
		expect(queue.summaries.value["1"]).toBe(built);

		answers.value = { ...answers.value, [first]: { "CODE-FULL": "yes" } };
		expect(queue.summaries.value["1"]).not.toBe(built);
		stop();
	});
});

describe("between visits", () => {
	it("keeps the rows and what the table said, and a new visit shows them without reading anything", async () => {
		const first = await recordedQueue();
		await first.queue.start();
		const kept = first.persistence.load();
		expect(kept.queue.rows).toHaveLength(3);
		expect(Object.keys(kept.queue.results)).toEqual(["1", "2", "3"]);

		const transport = await recordedTransport();
		const second = setup(transport, {
			store: first.store,
			values: first.values,
		});
		expect(second.queue.rows.value).toHaveLength(3);
		expect(second.queue.view.value.map((row) => row.summary?.verdict)).toEqual(
			first.queue.view.value.map((row) => row.summary?.verdict),
		);
		// Running again does not read the rows that already have a summary.
		await second.queue.start();
		expect(transport.requested).toHaveLength(0);
		expect(second.queue.run.value).toEqual({ status: "finished" });
	});

	it("checks a row again when it is opened in a new visit", async () => {
		const first = await recordedQueue();
		await first.queue.start();
		const transport = await recordedTransport();
		const second = setup(transport, {
			store: first.store,
			values: first.values,
		});
		second.queue.open(3);
		await untilNotRunning(second.check.state);
		expect(
			transport.requested.some((url) => url.includes("SydX-pages/tuido")),
		).toBe(true);
	});

	it("writes nothing back when the queue is emptied while it runs", async () => {
		const { queue, persistence, transport } = await recordedQueue();
		const running = queue.start();
		queue.clear();
		await running;
		expect(queue.run.value).toEqual({ status: "idle" });
		expect(queue.rows.value).toEqual([]);
		expect(Object.keys(queue.summaries.value)).toEqual([]);
		expect(persistence.load().queue).toEqual({ rows: [], results: {} });
		// The first row was already being read; no other row was.
		expect(transport.requested.some((url) => url.includes("snake-game"))).toBe(
			false,
		);
	});

	it("keeps an emptied queue empty", async () => {
		const first = await recordedQueue();
		await first.queue.start();
		first.queue.clear();
		expect(first.persistence.load().queue).toEqual({ rows: [], results: {} });
		expect(first.queue.rows.value).toEqual([]);
		expect(first.queue.run.value).toEqual({ status: "idle" });
	});

	it("still works when storage refuses every write", async () => {
		const transport = await recordedTransport();
		const broken = {
			store: {
				getItem: () => {
					throw new Error("blocked");
				},
				setItem: () => {
					throw new Error("quota");
				},
				removeItem: () => {
					throw new Error("blocked");
				},
			} satisfies KeyValueStore,
			values: new Map<string, string>(),
		};
		const { queue } = setup(transport, broken);
		queue.read(csvOf(recordedRows));
		queue.accept();
		await queue.start();
		expect(queue.run.value).toEqual({ status: "finished" });
	});
});
