import { describe, expect, it } from "vitest";
import { effortTerms, featureItems } from "./terms.ts";

// Synthetic READMEs: each holds one thing the readers look for.
describe("effortTerms", () => {
	it("finds the accounts, keys and services a README names, once each, as whole words", () => {
		const terms = effortTerms(
			"Create an account, then put your API key in `.env`. Needs Postgres and Docker. Log in with the token.",
		);
		expect(terms).toEqual({
			accounts: ["account", "log in"],
			keys: ["api key", "token", ".env"],
			services: ["postgres", "docker"],
		});
	});

	it("finds nothing in a README that asks for nothing", () => {
		expect(effortTerms("Open the page and press play.")).toEqual({
			accounts: [],
			keys: [],
			services: [],
		});
	});

	it("does not take part of a word for the word", () => {
		expect(
			effortTerms("The tokenizer and the registered trademark; accountable."),
		).toEqual({ accounts: [], keys: [], services: [] });
	});
});

describe("featureItems", () => {
	it("reads the bullets under a Features heading, up to the next heading of the same level", () => {
		const items = featureItems(
			[
				"# App",
				"",
				"## Features",
				"",
				"- Draw shapes",
				"- Save drawings",
				"",
				"### Planned",
				"",
				"- Share links",
				"",
				"## Install",
				"",
				"- npm install",
			].join("\n"),
		);
		expect(items).toEqual(["Draw shapes", "Save drawings", "Share links"]);
	});

	it.each([
		"## What it does",
		"## ✨ Highlights",
		"### Capabilities",
		"# Features",
	])("takes %s for a feature list", (heading) => {
		expect(featureItems(`${heading}\n\n- One thing\n`)).toEqual(["One thing"]);
	});

	it("takes numbered items too, and ignores prose and code", () => {
		const items = featureItems(
			"## Features\n\nIt does many things.\n\n1. First\n2. Second\n\n```\n- not an item\n```\n",
		);
		expect(items).toEqual(["First", "Second"]);
	});

	it("keeps at most eight items", () => {
		const bullets = Array.from({ length: 12 }, (_, n) => `- item ${n}`).join(
			"\n",
		);
		expect(featureItems(`## Features\n\n${bullets}\n`)).toHaveLength(8);
	});

	it("is empty when there is no such heading, or no list under it", () => {
		expect(featureItems("# App\n\n- a\n- b\n")).toEqual([]);
		expect(featureItems("## Features\n\nJust a sentence.\n")).toEqual([]);
		expect(featureItems("")).toEqual([]);
	});
});
