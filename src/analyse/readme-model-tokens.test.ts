import { describe, expect, it } from "vitest";
import { summariseReadme } from "./readme.ts";
import { withoutBareTokens } from "./readme-model-tokens.ts";

// "token" in a README about language models or about a game. Every README here is synthetic, in the
// shape of the READMEs of real LLM and MCP projects and of a metro game whose tokens are collectibles.

const settingsOf = (markdown: string) =>
	summariseReadme(markdown).settings.map(({ term }) => term);

describe("withoutBareTokens", () => {
	it("leaves a README that is not about language models or a game as it is", () => {
		const text = "Set the token in the settings. A token budget.";
		expect(withoutBareTokens(text, "A Discord bot.")).toBe(text);
	});

	it("leaves out the token of a model: a budget, a count, the next one", () => {
		const text =
			"An LLM tool. A token budget, token counts, and it predicts the next token.";
		expect(withoutBareTokens(text, "")).not.toMatch(/token/i);
	});

	it("leaves out a token in a snake_case name too: prompt_token_count, max_tokens", () => {
		const text =
			"An LLM tool: response.usage.prompt_token_count and max_tokens.";
		expect(withoutBareTokens(text, "")).not.toMatch(/token/i);
	});

	it.each([
		"Create an API token and paste it",
		"export github_token=abc",
		"set api_token in the file",
		"Set the bot token",
		"a GitHub token",
		"export GITHUB_TOKEN=abc",
		"TOKEN=abc",
		"the Hugging Face token",
		"an HF_TOKEN",
		"your access-token",
	])("keeps the credential in %j", (sentence) => {
		expect(withoutBareTokens(`An LLM tool. ${sentence}.`, "")).toMatch(
			/token/i,
		);
		expect(
			withoutBareTokens(`A game. ${sentence}.`, "A multiplayer game."),
		).toMatch(/token/i);
	});

	it("leaves out the token of a game when its opening says it is a game", () => {
		const text = "Collect tokens, jump barriers. A token ding plays.";
		expect(withoutBareTokens(text, "A game about a metro.")).not.toMatch(
			/token/i,
		);
	});

	it("the opening is where the game counts: a game named later does not", () => {
		const text = "Set the token before you start. It posts to a game server.";
		expect(withoutBareTokens(text, "A Discord bot.")).toBe(text);
	});
});

describe("settings in a README about language models", () => {
	it("a token budget is not a setting to document", () => {
		expect(
			settingsOf(
				"# Packer\n\nPacks a repository for an LLM within a token budget.\n\n- `--budget <tokens>`: the token budget.\n",
			),
		).toEqual([]);
	});

	it("an API token still is", () => {
		expect(
			settingsOf(
				"# Chat\n\nA chatbot on an LLM.\n\nSet an API token before you start.\n",
			),
		).toEqual(["token"]);
	});

	it("a bare token still is in a README that is not about language models", () => {
		expect(
			settingsOf(
				"# Bot\n\nA Discord bot.\n\nSet the token before you start.\n",
			),
		).toEqual(["token"]);
	});

	it("an API key and a .env file still are, whatever else it says about tokens", () => {
		expect(
			settingsOf(
				"# T\n\nAn LLM tool with a token budget.\n\nPut your API key in `.env`.\n",
			),
		).toEqual([".env", "api key"]);
	});
});

describe("settings in a README about a game", () => {
	// Measured on 1492 saved READMEs (2026-12-17): 91 had "token" as their only setting; of the 6 whose
	// opening says "game", 5 meant a collectible, a token system of a coin or a token bucket.
	const metro =
		"# Metro Runner\n\nA single-page game: drive a train, collect tokens, jump barriers.\n\n## Obstacles\n\nA barrier: jump over it, the token arc rewards the jump line.\n\n## Sound\n\nA token ding, a station chime.\n";

	it("a token that is collected is not a setting to document", () => {
		expect(settingsOf(metro)).toEqual([]);
	});

	it("an API token, a bot token and a .env file still are", () => {
		expect(
			settingsOf(
				"# Racer\n\nA multiplayer game.\n\nSet an API token and a bot token in `.env`.\n",
			),
		).toEqual([".env", "token"]);
	});

	it("a README that only later says game keeps its bare token", () => {
		expect(
			settingsOf(
				"# Relay\n\nA bot that posts scores.\n\nSet the token before you start. It works with any game server.\n",
			),
		).toEqual(["token"]);
	});
});
