import { describe, expect, it } from "vitest";
import { summariseReadme } from "./readme.ts";
import { withoutModelTokens } from "./readme-model-tokens.ts";

// "token" in a README about language models. Every README here is synthetic, in the shape of the
// READMEs of real LLM and MCP projects.

const settingsOf = (markdown: string) =>
	summariseReadme(markdown).settings.map(({ term }) => term);

describe("withoutModelTokens", () => {
	it("leaves a README that is not about language models as it is", () => {
		const text = "Set the token in the settings. A token budget.";
		expect(withoutModelTokens(text)).toBe(text);
	});

	it("leaves out the token of a model: a budget, a count, the next one", () => {
		const text =
			"An LLM tool. A token budget, token counts, and it predicts the next token.";
		expect(withoutModelTokens(text)).not.toMatch(/token/i);
	});

	it("leaves out a token in a snake_case name too: prompt_token_count, max_tokens", () => {
		const text =
			"An LLM tool: response.usage.prompt_token_count and max_tokens.";
		expect(withoutModelTokens(text)).not.toMatch(/token/i);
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
		expect(withoutModelTokens(`An LLM tool. ${sentence}.`)).toMatch(/token/i);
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
