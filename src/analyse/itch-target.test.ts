import { describe, expect, it } from "vitest";
import { classifyUrl } from "./classify.ts";
import { itchGame } from "./itch-target.ts";

describe("the game an itch.io link names", () => {
	it.each([
		["https://someone.itch.io/thing", { creator: "someone", game: "thing" }],
		["https://someone.itch.io/thing/", { creator: "someone", game: "thing" }],
		[
			"http://Someone.itch.io/Thing?secret=1",
			{ creator: "someone", game: "Thing" },
		],
		[
			"https://someone.itch.io/thing/devlog/12",
			{ creator: "someone", game: "thing" },
		],
		[
			"https://someone.itch.io/thing#download",
			{ creator: "someone", game: "thing" },
		],
	])("%s", (address, expected) => {
		expect(itchGame(classifyUrl(address))).toEqual(expected);
	});

	it.each([
		["a creator's page", "https://someone.itch.io/"],
		["a creator's page with no slash", "https://someone.itch.io"],
		["the site itself", "https://itch.io/games"],
		["a game jam page", "https://itch.io/jam/some-jam"],
		["another site", "https://someone.github.io/thing"],
		["not a link", "someone.itch.io/thing"],
		["nothing", ""],
	])("%s names no game", (_what, address) => {
		expect(itchGame(classifyUrl(address))).toBeUndefined();
	});
});
