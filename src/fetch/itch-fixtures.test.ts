// Recorded: how itch.io's public data answered on 2026-12-13 (fixtures/pages, see fixtures/NOTICE.md).
import { describe, expect, it } from "vitest";
import { loadFixtures, pagesFolder } from "./fixture-disk.ts";
import { getItchListing } from "./itch.ts";

const now = () => new Date("2026-12-13T12:00:00.000Z");

async function ask(creator: string, game: string) {
	const transport = await loadFixtures([pagesFolder], "browser");
	return getItchListing(transport, { creator, game }, { now });
}

describe("itch.io's data, as recorded", () => {
	it("a real game is found with its title and price", async () => {
		expect(await ask("ninja-muffin24", "funkin")).toMatchObject({
			ok: true,
			value: { found: true, title: "Friday Night Funkin'", price: "$0.00" },
			source: { url: "https://ninja-muffin24.itch.io/funkin" },
		});
	});

	it("a game that is not there is no game, and the creator is known", async () => {
		expect(await ask("ninja-muffin24", "no-such-game-xq")).toMatchObject({
			ok: true,
			value: { found: false, missing: "game" },
		});
	});

	it("a creator that is not there is no creator", async () => {
		expect(
			await ask("shipshape-no-such-creator-xq", "no-such-game"),
		).toMatchObject({ ok: true, value: { found: false, missing: "creator" } });
	});
});
