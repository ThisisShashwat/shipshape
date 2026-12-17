// @vitest-environment happy-dom
import {
	cleanup,
	fireEvent,
	screen,
	waitFor,
	within,
} from "@testing-library/preact";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { repositoryAnswers } from "../engine/test-repositories.ts";
import { FixtureTransport } from "../fetch/fixture.ts";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import { storageKey } from "./storage.ts";
import { brokenStorage, memoryStorage, openApp } from "./test-render.tsx";
import { holdFirstRequest } from "./test-support.ts";

beforeEach(() => {
	location.hash = "";
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

const recordedRows = [
	"https://github.com/pod4g/hiper",
	"https://github.com/ramazancetinkaya/snake-game",
	"https://github.com/SydX-pages/tuido",
];

const recordedQueue = () =>
	loadFixtures([
		fixtureFolder("pod4g__hiper"),
		fixtureFolder("ramazancetinkaya__snake-game"),
		fixtureFolder("SydX-pages__tuido"),
		pagesFolder,
		registriesFolder,
	]);

/** Rows as pasted from a spreadsheet: two columns shipshape does not read, with names and addresses in them. */
const pasted = [
	"Name\tEmail\tCode URL\tPlayable URL",
	...recordedRows.map(
		(url, index) =>
			`Grace Hopper ${index}\tgrace${index}@example.test\t${url}\t`,
	),
].join("\n");

async function goToQueue() {
	location.hash = "#/queue";
	await screen.findByRole("heading", { level: 2, name: "Queue" });
}

function paste(text: string) {
	fireEvent.input(screen.getByLabelText(/Paste rows/), {
		target: { value: text },
	});
	fireEvent.click(screen.getByRole("button", { name: "Preview the rows" }));
}

const click = (name: string | RegExp) =>
	fireEvent.click(screen.getByRole("button", { name }));

/** Open the queue page on a transport, paste the recorded rows and accept them. */
async function queueOver(
	transport: Awaited<ReturnType<typeof recordedQueue>> | FixtureTransport,
	storage?: ReturnType<typeof memoryStorage>["store"],
	text = pasted,
) {
	const app = openApp(transport, storage ? { storage } : {});
	await goToQueue();
	paste(text);
	click("Use these rows");
	return app;
}

const rowOf = (n: number) =>
	[...document.querySelectorAll("tr[data-row]")].find(
		(row) => row.getAttribute("data-row") === String(n),
	) as HTMLElement;
const text = () => document.body.textContent ?? "";

describe("adding rows", () => {
	it("previews pasted rows before anything runs, and drops the columns it does not read", async () => {
		const transport = await recordedQueue();
		openApp(transport);
		await goToQueue();
		paste(pasted);
		const preview = screen.getByRole("region", { name: "Preview" });
		expect(preview.textContent).toContain("3 rows can be checked.");
		expect(preview.textContent).toContain("2 other columns were dropped");
		expect(preview.textContent).toContain("https://github.com/pod4g/hiper");
		expect(text()).not.toContain("Grace Hopper");
		expect(text()).not.toContain("example.test");
		// Nothing runs and nothing is kept until the rows are used.
		expect(transport.requested).toHaveLength(0);
		expect(screen.queryByRole("table")).toBeNull();
	});

	it("never shows or stores the personal columns, whatever happens next", async () => {
		const transport = await recordedQueue();
		const { store, values } = memoryStorage();
		await queueOver(transport, store);
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		expect(text()).not.toContain("Grace Hopper");
		expect(text()).not.toContain("example.test");
		const stored = values.get(storageKey) ?? "";
		expect(stored).toContain("pod4g/hiper");
		expect(stored).not.toContain("Grace");
		expect(stored).not.toContain("example.test");
	});

	it("says why a file cannot be read, and lists a row that cannot be used", async () => {
		openApp(await recordedQueue());
		await goToQueue();
		paste("Name,Email\nA,a@example.test");
		expect((await screen.findByRole("alert")).textContent).toContain(
			"no Code URL column",
		);
		paste("Code URL\n\nhttps://github.com/pod4g/hiper\n,x");
		const preview = screen.getByRole("region", { name: "Preview" });
		expect(preview.textContent).toContain("1 row can be checked.");
	});

	it("reads a chosen file", async () => {
		openApp(await recordedQueue());
		await goToQueue();
		const input = screen.getByLabelText(
			"Or choose a CSV file",
		) as HTMLInputElement;
		const file = new File(
			["Code URL,Playable URL\nhttps://github.com/pod4g/hiper,"],
			"rows.csv",
			{ type: "text/csv" },
		);
		Object.defineProperty(input, "files", {
			value: [file],
			configurable: true,
		});
		fireEvent.change(input);
		const preview = await screen.findByRole("region", { name: "Preview" });
		expect(preview.textContent).toContain("1 row can be checked.");
	});

	it("can discard a preview", async () => {
		openApp(await recordedQueue());
		await goToQueue();
		paste(pasted);
		click("Discard");
		expect(screen.queryByRole("region", { name: "Preview" })).toBeNull();
	});
});

describe("running the queue", () => {
	it("checks every row and shows each verdict in the table", async () => {
		await queueOver(await recordedQueue());
		const table = screen.getByRole("table");
		expect(within(table).getAllByText("Not checked yet")).toHaveLength(3);
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		expect(within(table).queryAllByText("Not checked yet")).toHaveLength(0);
		for (const n of [1, 2, 3]) {
			expect(rowOf(n).textContent).toMatch(
				/Ready|Needs changes|Not eligible|Not decided/,
			);
		}
		expect(
			screen.getByRole("table").querySelector("caption")?.textContent,
		).toBe("3 of 3 rows shown");
	});

	it("pauses after the row being checked and goes on from there", async () => {
		const transport = await recordedQueue();
		const { firstAsked, release } = holdFirstRequest(transport);
		await queueOver(transport);
		click("Check the rows");
		// Pause is pressed while the first row is being checked: that row is finished, the next is not begun.
		await firstAsked;
		await screen.findByRole("button", { name: "Pause" });
		click("Pause");
		release();
		await screen.findByText(/^Paused: 1 of 3 rows are checked\./);
		expect(transport.requested.some((url) => url.includes("snake-game"))).toBe(
			false,
		);
		click("Resume");
		await screen.findByText("All 3 rows are checked.");
	});

	it("reads the pages of the rows already checked when a program that rules on pages is chosen, says how many, and pauses", async () => {
		const transport = await recordedQueue();
		await queueOver(transport);
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		const asked = transport.requested.length;

		const { firstAsked, release } = holdFirstRequest(transport);
		const select = await screen.findByLabelText("Program rules (optional)");
		await screen.findByRole("option", { name: "flavorless" });
		fireEvent.change(select, { target: { value: "flavorless" } });
		await firstAsked;
		// the first row (a command line tool) has no page to ask for; the second is the one being read
		await screen.findByText(
			"Reading the pages of 3 rows for the program: 1 of 3 done.",
		);
		await screen.findByRole("button", { name: "Pause" });
		click("Pause");
		await screen.findByText(
			/^Pausing after the row being read: Reading the pages of 3 rows/,
		);
		release();
		await screen.findByText(/^Paused: 3 of 3 rows are checked\./);
		click("Resume");
		await screen.findByText("All 3 rows are checked.");
		expect(
			transport.requested
				.slice(asked)
				.filter((url) => url.startsWith("https://api.github.com/")),
		).toEqual([]);
	});

	it("stops at the rate limit with the reset time, keeps the rows done, and resumes", async () => {
		// Two synthetic repositories: GitHub says 3 requests are left after the first, 4900 after the second.
		const transport = FixtureTransport.fromRecordings([
			...repositoryAnswers("a", 3),
			...repositoryAnswers("b", 4900),
		]);
		await queueOver(
			transport,
			undefined,
			"Code URL\nhttps://github.com/o/a\nhttps://github.com/o/b",
		);
		click("Check the rows");
		const stopped = await screen.findByText(/request limit is used up/);
		expect(stopped.textContent).toContain("1 of 2 rows are checked and kept");
		expect(stopped.textContent).toContain("resets at 2026-12-12 13:00 UTC");
		expect(rowOf(1).textContent).not.toContain("Not checked yet");
		expect(rowOf(2).textContent).toContain("Not checked yet");
		expect(transport.requested.some((url) => url.includes("/o/b"))).toBe(false);

		click("Resume");
		await screen.findByText("All 2 rows are checked.");
		expect(rowOf(2).textContent).not.toContain("Not checked yet");
	});

	it("checks everything again on request, and empties the queue on request", async () => {
		const transport = await recordedQueue();
		await queueOver(transport);
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		const asked = transport.requested.length;
		click("Check all again");
		await waitFor(() =>
			expect(transport.requested.length).toBeGreaterThan(asked),
		);
		await screen.findByText("All 3 rows are checked.");
		click("Clear the queue");
		expect(screen.queryByRole("table")).toBeNull();
	});
});

describe("filtering and sorting", () => {
	it("filters the table and sorts it, and says how many rows are shown", async () => {
		await queueOver(await recordedQueue());
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");

		fireEvent.change(screen.getByLabelText("Show"), {
			target: { value: "unchecked" },
		});
		expect(
			screen.getByRole("table").querySelector("caption")?.textContent,
		).toBe("0 of 3 rows shown");
		fireEvent.change(screen.getByLabelText("Show"), {
			target: { value: "all" },
		});

		fireEvent.change(screen.getByLabelText("Sort by"), {
			target: { value: "waiting" },
		});
		const waiting = [...document.querySelectorAll("tr[data-row]")].map((row) =>
			Number(row.querySelectorAll("td")[3]?.textContent),
		);
		expect(waiting).toEqual([...waiting].sort((a, b) => b - a));
	});
});

/** Catch the files the page offers to save: their contents and their names. */
function captureDownload() {
	const blobs: Blob[] = [];
	const names: string[] = [];
	URL.createObjectURL = (blob: Blob | MediaSource) => {
		blobs.push(blob as Blob);
		return "blob:test";
	};
	URL.revokeObjectURL = () => undefined;
	vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
		this: HTMLAnchorElement,
	) {
		names.push(this.download);
	});
	return { blobs, names };
}

describe("downloading the table", () => {
	const download = () =>
		fireEvent.click(
			screen.getByRole("button", { name: "Download the table as CSV" }),
		);

	it("offers the rows as a CSV file with their verdicts, and none of the columns it dropped", async () => {
		await queueOver(await recordedQueue());
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		const { blobs, names } = captureDownload();
		download();
		expect(names).toEqual(["shipshape-queue.csv"]);
		expect(blobs[0]?.type).toBe("text/csv");
		const lines = ((await blobs[0]?.text()) ?? "").trim().split("\n");
		expect(lines[0]).toBe(
			"row,code_url,verdict,failed,warnings,waiting,unreadable",
		);
		expect(lines.slice(1).map((line) => line.split(",").slice(0, 2))).toEqual([
			["1", "https://github.com/pod4g/hiper"],
			["2", "https://github.com/ramazancetinkaya/snake-game"],
			["3", "https://github.com/SydX-pages/tuido"],
		]);
		for (const line of lines.slice(1)) {
			expect(line.split(",")[2]).toMatch(
				/^(ready|needs-changes|not-eligible|undecided)$/,
			);
		}
		expect(await blobs[0]?.text()).not.toMatch(/Grace|example\.test/);
		expect(text()).toContain("The table is downloaded as shipshape-queue.csv.");
	});

	it("writes the rows that are shown, in the order shown, and is off when none are", async () => {
		await queueOver(await recordedQueue());
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		const { blobs } = captureDownload();
		fireEvent.change(screen.getByLabelText("Show"), {
			target: { value: "unchecked" },
		});
		expect(
			screen.getByRole("button", { name: "Download the table as CSV" }),
		).toHaveProperty("disabled", true);
		fireEvent.change(screen.getByLabelText("Show"), {
			target: { value: "all" },
		});
		fireEvent.change(screen.getByLabelText("Sort by"), {
			target: { value: "waiting" },
		});
		download();
		const shown = [...document.querySelectorAll("tr[data-row]")].map((row) =>
			row.getAttribute("data-row"),
		);
		const written = ((await blobs[0]?.text()) ?? "")
			.trim()
			.split("\n")
			.slice(1)
			.map((line) => line.split(",")[0]);
		expect(written).toEqual(shown);
	});

	it("includes a row not checked yet with only its number and address", async () => {
		await queueOver(await recordedQueue());
		const { blobs } = captureDownload();
		download();
		const lines = ((await blobs[0]?.text()) ?? "").trim().split("\n");
		expect(lines[1]).toBe("1,https://github.com/pod4g/hiper,,,,,");
	});
});

describe("downloading the comments", () => {
	const downloadComments = () =>
		fireEvent.click(
			screen.getByRole("button", { name: "Download the comments" }),
		);

	/** The bullets of the "Still to check" block of the comment under one row's heading. */
	function stillToCheck(file: string, row: number): string[] {
		const start = file.indexOf(`## Row ${row}:`);
		const next = file.indexOf("\n## Row ", start + 1);
		const section = file.slice(start, next === -1 ? undefined : next);
		const block = section.split("(a person needs to confirm these)\n\n")[1];
		return block?.split("\n\n")[0]?.split("\n") ?? [];
	}

	it("writes the comment of each checked row in one Markdown file, with none of the columns it dropped", async () => {
		await queueOver(await recordedQueue());
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		const { blobs, names } = captureDownload();
		downloadComments();
		expect(names).toEqual(["shipshape-queue-comments.md"]);
		expect(blobs[0]?.type).toBe("text/markdown");
		const file = (await blobs[0]?.text()) ?? "";
		expect(file.split("\n").filter((line) => line.startsWith("## "))).toEqual([
			"## Row 1: <https://github.com/pod4g/hiper>",
			"## Row 2: <https://github.com/ramazancetinkaya/snake-game>",
			"## Row 3: <https://github.com/SydX-pages/tuido>",
		]);
		expect(file).toContain(
			"3 rows: 3 with a comment, 0 not checked in this visit.",
		);
		expect(file.match(/^Verdict: /gm)).toHaveLength(3);
		expect(file.match(/^Thanks for submitting your project!/gm)).toHaveLength(
			3,
		);
		expect(file).not.toMatch(/Grace|example\.test/);
		expect(text()).toContain(
			"The comments of 3 of 3 rows are downloaded as shipshape-queue-comments.md.",
		);
	});

	it("says which rows were not checked, and writes no comment for them, when the run is paused", async () => {
		const transport = await recordedQueue();
		const { firstAsked, release } = holdFirstRequest(transport);
		await queueOver(transport);
		click("Check the rows");
		await firstAsked;
		await screen.findByRole("button", { name: "Pause" });
		click("Pause");
		release();
		await screen.findByText(/^Paused: 1 of 3 rows are checked\./);
		const { blobs } = captureDownload();
		downloadComments();
		const file = (await blobs[0]?.text()) ?? "";
		expect(file).toContain(
			"3 rows: 1 with a comment, 2 not checked in this visit.",
		);
		expect(file.match(/^Verdict: /gm)).toHaveLength(1);
		expect(
			file.match(/^Not checked in this visit, so there is no comment\./gm),
		).toHaveLength(2);
		expect(text()).toContain(
			"The comments of 1 of 3 rows are downloaded as shipshape-queue-comments.md.",
		);
	});

	it("writes the rows that are shown, in the order shown", async () => {
		await queueOver(await recordedQueue());
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		const { blobs } = captureDownload();
		fireEvent.change(screen.getByLabelText("Sort by"), {
			target: { value: "verdict" },
		});
		const shown = [...document.querySelectorAll("tr[data-row]")].map((row) =>
			row.getAttribute("data-row"),
		);
		downloadComments();
		const file = (await blobs[0]?.text()) ?? "";
		expect(
			file
				.split("\n")
				.flatMap((line) => /^## Row (\d+):/.exec(line)?.[1] ?? []),
		).toEqual(shown);
	});

	it("applies the answers given so far: an answered question leaves the comment's list of what is still to check", async () => {
		await queueOver(await recordedQueue());
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		const { blobs } = captureDownload();
		downloadComments();
		const before = stillToCheck((await blobs[0]?.text()) ?? "", 1);
		expect(before.length).toBeGreaterThan(0);

		fireEvent.click(
			within(rowOf(1)).getByRole("button", { name: "Open row 1" }),
		);
		await screen.findByRole("heading", { name: /^Verdict:/ });
		await waitFor(() => expect(document.activeElement?.id).toBe("page-title"));
		fireEvent.keyDown(document.body, { key: "]" });
		fireEvent.keyDown(document.body, { key: "y" });
		location.hash = "#/queue";
		await goToQueue();

		downloadComments();
		const after = stillToCheck((await blobs[1]?.text()) ?? "", 1);
		expect(after).toHaveLength(before.length - 1);
	});

	it("writes no file, and says why, when no row shown was checked in this visit", async () => {
		const { store } = memoryStorage();
		await queueOver(await recordedQueue(), store);
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		cleanup();
		location.hash = "";

		openApp(await recordedQueue(), { storage: store });
		await goToQueue();
		const { blobs, names } = captureDownload();
		downloadComments();
		expect(blobs).toHaveLength(0);
		expect(names).toHaveLength(0);
		expect(text()).toContain(
			"None of the rows shown was checked in this visit, so there is no comment to write. Check the rows first.",
		);
	});

	it("is off when no row is shown", async () => {
		await queueOver(await recordedQueue());
		fireEvent.change(screen.getByLabelText("Show"), {
			target: { value: "waiting" },
		});
		expect(
			screen.getByRole("button", { name: "Download the comments" }),
		).toHaveProperty("disabled", true);
	});
});

describe("the keyboard", () => {
	async function checkedQueue() {
		const transport = await recordedQueue();
		const app = await queueOver(transport);
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		return { app, transport };
	}

	const press = (key: string) => fireEvent.keyDown(document.body, { key });
	const on = () =>
		document.querySelector('tr[aria-current="true"]')?.getAttribute("data-row");

	it("moves through the rows with j and k, and stops at the ends", async () => {
		await checkedQueue();
		press("j");
		expect(on()).toBe("1");
		press("j");
		press("j");
		press("j");
		expect(on()).toBe("3");
		press("k");
		expect(on()).toBe("2");
		await waitFor(() => expect(document.activeElement).toBe(rowOf(2)));
		press("k");
		press("k");
		expect(on()).toBe("1");
	});

	it("jumps to the next and the previous row with questions waiting, round the end", async () => {
		await checkedQueue();
		const waitingRows = [...document.querySelectorAll("tr[data-row]")]
			.filter((row) => Number(row.querySelectorAll("td")[3]?.textContent) > 0)
			.map((row) => row.getAttribute("data-row"));
		expect(waitingRows.length).toBeGreaterThan(0);
		press("]");
		expect(on()).toBe(waitingRows[0]);
		press("[");
		expect(on()).toBe(waitingRows.at(-1));
	});

	it("opens the row it is on with Enter, in the check view, with its result and no request", async () => {
		const { transport } = await checkedQueue();
		const asked = transport.requested.length;
		press("j");
		press("j");
		press("Enter");
		await screen.findByRole("heading", { name: /^Verdict:/ });
		expect(location.hash).toBe("#/check");
		expect((screen.getByLabelText("Code URL") as HTMLInputElement).value).toBe(
			recordedRows[1],
		);
		expect(transport.requested).toHaveLength(asked);
	});

	it("does not open a row on Enter pressed on a button", async () => {
		await checkedQueue();
		press("j");
		const button = screen.getByRole("button", { name: "Check all again" });
		fireEvent.keyDown(button, { key: "Enter" });
		expect(location.hash).toBe("#/queue");
	});

	it("shows and hides the queue's own list of shortcuts", async () => {
		await checkedQueue();
		press("?");
		expect(
			screen.getByRole("region", { name: "Keyboard shortcuts" }).textContent,
		).toContain("Open the row you are on");
		press("Escape");
		expect(
			screen.queryByRole("region", { name: "Keyboard shortcuts" }),
		).toBeNull();
	});

	it("goes to the box for pasting rows with /", async () => {
		await checkedQueue();
		const notPrevented = fireEvent.keyDown(document.body, { key: "/" });
		expect(notPrevented).toBe(false);
		expect(document.activeElement?.id).toBe("paste-rows");
	});
});

describe("opening a row", () => {
	it("opens its result from the button, keeps answers given there, and shows fewer questions waiting back in the table", async () => {
		const transport = await recordedQueue();
		await queueOver(transport);
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		const before = Number(rowOf(1).querySelectorAll("td")[3]?.textContent);
		expect(before).toBeGreaterThan(0);

		fireEvent.click(
			within(rowOf(1)).getByRole("button", { name: "Open row 1" }),
		);
		await screen.findByRole("heading", { name: /^Verdict:/ });
		// A page change ends with focus on the page's heading, after every effect of the page has run, shortcuts included.
		await waitFor(() => expect(document.activeElement?.id).toBe("page-title"));
		fireEvent.keyDown(document.body, { key: "]" });
		fireEvent.keyDown(document.body, { key: "y" });

		location.hash = "#/queue";
		await goToQueue();
		const after = Number(rowOf(1).querySelectorAll("td")[3]?.textContent);
		expect(after).toBe(before - 1);
	});

	it("checks a row opened when this visit has no result for it", async () => {
		const transport = await recordedQueue();
		const { store } = memoryStorage();
		await queueOver(transport, store);
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		cleanup();
		location.hash = "";

		const second = await recordedQueue();
		openApp(second, { storage: store });
		await goToQueue();
		fireEvent.click(
			within(rowOf(3)).getByRole("button", { name: "Open row 3" }),
		);
		await screen.findByRole("heading", { name: /^Verdict:/ });
		expect(
			second.requested.some((url) => url.includes("SydX-pages/tuido")),
		).toBe(true);
	});
});

describe("between visits", () => {
	it("shows the queue and its verdicts after a reload without reading anything", async () => {
		const { store } = memoryStorage();
		const first = await recordedQueue();
		await queueOver(first, store);
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		const verdicts = [1, 2, 3].map(
			(n) => rowOf(n).querySelectorAll("td")[1]?.textContent,
		);
		cleanup();
		location.hash = "";

		const second = await recordedQueue();
		openApp(second, { storage: store });
		await goToQueue();
		expect(
			[1, 2, 3].map((n) => rowOf(n).querySelectorAll("td")[1]?.textContent),
		).toEqual(verdicts);
		expect(
			screen.queryByRole("button", { name: /^Check the rows/ }),
		).toBeNull();
		expect(second.requested).toHaveLength(0);
	});
});

describe("storage that does not work", () => {
	it("breaks nothing", async () => {
		await queueOver(await recordedQueue(), brokenStorage);
		click("Check the rows");
		await screen.findByText("All 3 rows are checked.");
		expect(rowOf(1).textContent).not.toContain("Not checked yet");
	});
});

describe("the page", () => {
	it("is a page of its own in the navigation, and says what it needs a token for", async () => {
		openApp(await recordedQueue());
		await goToQueue();
		expect(
			within(screen.getByRole("navigation"))
				.getByText("Queue")
				.getAttribute("aria-current"),
		).toBe("page");
		await waitFor(() => expect(document.title).toBe("Queue · shipshape"));
		paste(pasted);
		expect(screen.getByRole("region", { name: "Preview" }).textContent).toMatch(
			/About \d+ GitHub requests\. Without a token GitHub allows 60 an hour/,
		);
	});

	it("has status text for a screen reader", async () => {
		openApp(await recordedQueue());
		await goToQueue();
		paste(pasted);
		click("Use these rows");
		expect(screen.getByText(/^0 of 3 rows are checked\./)).toBeTruthy();
	});
});
