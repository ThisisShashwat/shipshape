// What a check asks of itch.io. The answers of itch.io's data are real (fixtures/pages, 2026-12-13);
// the page of an itch.io game, which a browser may not read, is the failure a browser gives. The Code
// URL is not a repository link, so nothing is read from GitHub.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
	type FixtureIndex,
	FixtureTransport,
	type Recorded,
} from "../fetch/fixture.ts";
import { pagesFolder } from "../fetch/fixture-disk.ts";
import { checkSubmission } from "./check.ts";
import { gather } from "./gather.ts";

const clock = () => new Date("2026-12-13T12:00:00Z");

/** An answer a browser may not read: the request fails. */
const refused = (url: string): Recorded => ({
	url,
	status: 0,
	headers: {},
	error: { reason: "browser-cors" },
});

const dataAddress = (creator: string, game: string) =>
	`https://${creator}.itch.io/${game}/data.json`;

/** The recorded pages, with these answers in front of them (in memory, by address). */
async function transportWith(
	kind: "browser" | "node",
	...answers: Recorded[]
): Promise<FixtureTransport> {
	const recorded = JSON.parse(
		await readFile(join(pagesFolder, "index.json"), "utf8"),
	) as FixtureIndex;
	const memory = new Map<string, string>();
	const index: FixtureIndex = {};
	for (const [position, answer] of answers.entries()) {
		index[answer.url] = `memory:${position}`;
		memory.set(`memory:${position}`, JSON.stringify(answer));
	}
	for (const [url, file] of Object.entries(recorded)) {
		index[url] ??= join(pagesFolder, file);
	}
	return new FixtureTransport(
		index,
		(file) =>
			memory.has(file)
				? Promise.resolve(memory.get(file) ?? "")
				: readFile(file, "utf8"),
		kind,
	);
}

const submissionFor = (playableUrl: string) => ({
	codeUrl: "not a repository link",
	playableUrl,
	types: ["game-web" as const],
});

async function gatherOn(transport: FixtureTransport, playableUrl: string) {
	return gather(submissionFor(playableUrl), transport, { now: clock });
}

describe("gather reads itch.io's data in a browser", () => {
	it("asks for the data of the game the link names, and keeps what it says", async () => {
		const game = "https://ninja-muffin24.itch.io/funkin";
		const transport = await transportWith("browser", refused(game));
		const facts = await gatherOn(transport, game);
		expect(facts.listing).toMatchObject({
			ok: true,
			value: { found: true, title: "Friday Night Funkin'", price: "$0.00" },
			source: {
				label: "itch.io's data for the game",
				url: game,
				readAt: "2026-12-13T12:00:00.000Z",
			},
		});
		expect(transport.requested).toContain(
			dataAddress("ninja-muffin24", "funkin"),
		);
		expect(transport.unrecorded).toEqual([]);
	});

	it("keeps a game that is not there as an answer", async () => {
		const game = "https://ninja-muffin24.itch.io/no-such-game-xq";
		const facts = await gatherOn(
			await transportWith("browser", refused(game)),
			game,
		);
		expect(facts.listing).toMatchObject({
			ok: true,
			value: { found: false, missing: "game" },
		});
	});

	it("keeps a creator that is not there as an answer", async () => {
		const game = "https://shipshape-no-such-creator-xq.itch.io/no-such-game";
		const facts = await gatherOn(
			await transportWith("browser", refused(game)),
			game,
		);
		expect(facts.listing).toMatchObject({
			ok: true,
			value: { found: false, missing: "creator" },
		});
	});

	it("says why when the data could not be read, and not that the browser is not allowed", async () => {
		const game = "https://ninja-muffin24.itch.io/funkin";
		const facts = await gatherOn(
			await transportWith(
				"browser",
				refused(game),
				refused(dataAddress("ninja-muffin24", "funkin")),
			),
			game,
		);
		expect(facts.listing).toMatchObject({
			ok: false,
			why: { reason: "network", detail: expect.stringContaining("limiting") },
		});
	});

	it.each([
		["a creator's page", "https://ninja-muffin24.itch.io/"],
		["a page of another site", "https://ninja-muffin24.github.io/funkin"],
	])("does not ask for %s", async (_what, link) => {
		const transport = await transportWith("browser", refused(link));
		const facts = await gatherOn(transport, link);
		expect(facts.listing).toBeUndefined();
		expect(transport.requested.join()).not.toContain("data.json");
	});
});

describe("gather leaves itch.io's data alone on the command line", () => {
	it("reads the page and asks no second question", async () => {
		const game = "https://ninja-muffin24.itch.io/funkin";
		const transport = await transportWith("node", {
			url: game,
			status: 200,
			headers: { "content-type": "text/html" },
			body: "<title>Friday Night Funkin' by ninjamuffin99</title>",
		});
		const facts = await gatherOn(transport, game);
		expect(facts.listing).toBeUndefined();
		expect(transport.requested.join()).not.toContain("data.json");
	});
});

describe("PLAY-REACHABLE on an itch.io game, in a browser, on recorded answers", () => {
	async function reached(game: string) {
		const { report } = await checkSubmission(
			submissionFor(game),
			await transportWith("browser", refused(game)),
			{ now: clock, toolVersion: "0.0.0-test" },
		);
		return report.results.find((result) => result.ruleId === "PLAY-REACHABLE");
	}

	it("is met for a game itch.io has", async () => {
		expect(
			await reached("https://ninja-muffin24.itch.io/funkin"),
		).toMatchObject({ status: "pass" });
	});

	it("fails for a game itch.io does not have", async () => {
		expect(
			await reached("https://ninja-muffin24.itch.io/no-such-game-xq"),
		).toMatchObject({ status: "fail" });
	});
});
