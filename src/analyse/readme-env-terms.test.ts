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

	// `normalise` drops the dot of ".env", so the word "env" alone read as a file of settings.
	it.each([
		"Create a virtual env first, then install the packages.",
		"Activate the conda env before you run it.",
		"A synth with a filter env and an amp env.",
		"The dev env is a docker compose file.",
		"Run `$env:PORT = '3001'` in PowerShell, then start it.",
		"Use `pnpm dev:start-env` to start the services.",
		"The board is an Arduino MKR ENV Shield.",
		"The interpreter is ~/tools/env/bin/python.",
		"| LFO / ENV / ARP | The LFOs and the envelopes |",
		"ENV instruction.",
	])("does not read the abbreviation env as a .env file: %j", (markdown) => {
		expect(envTerms(markdown)).toEqual([]);
		expect(summariseReadme(markdown).settings).toEqual([]);
	});

	it.each([
		"Create a .env file with your settings.",
		"Put them in `.env.local`.",
		"Copy `.env.example` to `.ENV`.",
		"Set the env variables listed below.",
		"Copy the env file and fill it in.",
		"The names are env vars, listed below.",
		"Settings live in a dot env file.",
		"Read process.env.API_URL for the address.",
		"The installer writes /etc/app/app.env with a fresh key.",
		"A named bundle of env-var names.",
	])("still reads %j as a file or variables of settings", (markdown) => {
		expect(envTerms(markdown)).toContain(".env");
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
