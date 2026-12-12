import { describe, expect, it } from "vitest";
import { summariseReadme } from "./readme.ts";

// Every README line here is hand-made (synthetic), in the shape of what real projects wrote.
const envTerms = (markdown: string) => summariseReadme(markdown).mentions.env;

describe("the settings and keys a README mentions", () => {
	it.each([
		"- [x] dash-collectables in secret areas\n",
		"Find the secret ending and the secret level.\n",
		"A secret passage opens in the cave.\n",
		"The Secret Boss waits behind a secret-door.\n",
		"# Game\n\nHidden secrets wait in every room.\n",
	])("does not read a secret of a game as a key: %j", (markdown) => {
		expect(envTerms(markdown)).toEqual([]);
	});

	it.each([
		["Put your SECRET_KEY in the .env file.", ["secret", ".env"]],
		["Add the client secret from the dashboard.", ["client secret"]],
		["Create a secret before you start.", ["secret"]],
		["Create a token and a secret.", ["token", "secret"]],
		["Create a bot token.", ["token"]],
	])("reads %j as a setting the project needs", (markdown, expected) => {
		expect(envTerms(markdown)).toEqual(expect.arrayContaining(expected));
	});

	it("reads a key beside a secret of a game as a key", () => {
		expect(
			envTerms("Add your API secret. Find the secret ending for a prize."),
		).toEqual(["secret"]);
	});

	it("does not take the settings stated for a game's secret either", () => {
		expect(summariseReadme("Find every secret level.\n").settings).toEqual([]);
	});
});
