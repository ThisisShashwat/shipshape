import { expect, test } from "@playwright/test";
import { serveRecorded } from "./recorded.ts";

// An itch.io game in a real browser. itch.io's pages cannot be read from another site, but its public
// data for a game can (src/catalogue/cors.ts, measured 2026-12-13), so the web app asks for that and
// decides what it can: whether the game exists. What the page offers (a browser version, downloads)
// stays "could not be read here".
// The data is answered from recorded responses (fixtures/pages); the game's page is refused, as it is
// to a real browser.

const code = "ramazancetinkaya__snake-game";
const dataFile = /\.itch\.io\/[^/]+\/data\.json$/;
/** The reader of itch.io's data is a file of its own, fetched only for an itch.io game. */
const readerFile = /\/assets\/itch-[\w-]+\.js$/;

async function check(
	page: import("@playwright/test").Page,
	game: string,
): Promise<{ requests: string[]; unrecorded: string[] }> {
	const log = await serveRecorded(page, [code, "pages"]);
	await page.goto("/");
	await page
		.getByLabel("Code URL")
		.fill("https://github.com/ramazancetinkaya/snake-game");
	await page.getByLabel("Playable URL").fill(game);
	await page.getByLabel("Project type").selectOption("game-web");
	await page.getByRole("button", { name: "Check" }).click();
	await expect(page.getByRole("heading", { name: /^Verdict:/ })).toBeVisible();
	return {
		requests: log.requests.map((request) => request.url),
		unrecorded: log.unrecorded,
	};
}

test("a game itch.io has: PLAY-REACHABLE passes from its data, and the rules that read the page say they could not", async ({
	page,
}) => {
	const game = "https://ninja-muffin24.itch.io/funkin";
	const { requests, unrecorded } = await check(page, game);

	const reachable = page.locator('[data-rule="PLAY-REACHABLE"]');
	await expect(reachable).toContainText("Pass");
	await expect(reachable).toContainText(
		'itch.io has this game ("Friday Night Funkin\'")',
	);
	await expect(reachable).toContainText("is not checked here");
	// Whether it plays in the browser is in the page, which a browser may not read.
	await expect(page.locator('[data-rule="GAME-WEB-HOST"]')).toContainText(
		"Could not be read in this browser",
	);

	// One request for the game's data, and the page itself asked the way a browser asks (and refused).
	expect(requests.filter((url) => dataFile.test(url))).toEqual([
		`${game}/data.json`,
	]);
	expect(requests.filter((url) => readerFile.test(url))).toHaveLength(1);
	expect(unrecorded).toEqual([]);
});

test("a game that is not on itch.io fetches neither the reader of itch.io's data nor the data", async ({
	page,
}) => {
	const { requests } = await check(
		page,
		"https://ramazancetinkaya.github.io/snake-game/",
	);
	expect(requests.filter((url) => readerFile.test(url))).toEqual([]);
	expect(requests.filter((url) => dataFile.test(url))).toEqual([]);
});

test("a game itch.io does not have: PLAY-REACHABLE fails and says the name may be misspelt", async ({
	page,
}) => {
	await check(page, "https://ninja-muffin24.itch.io/no-such-game-xq");
	const reachable = page.locator('[data-rule="PLAY-REACHABLE"]');
	await expect(reachable).toContainText("Fail");
	await expect(reachable).toContainText("itch.io has no game at this address");
});

test("a creator itch.io does not have: PLAY-REACHABLE fails and says which part is wrong", async ({
	page,
}) => {
	await check(
		page,
		"https://shipshape-no-such-creator-xq.itch.io/no-such-game",
	);
	await expect(page.locator('[data-rule="PLAY-REACHABLE"]')).toContainText(
		"itch.io has no creator by the name in this link",
	);
});
