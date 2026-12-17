import { describe, expect, it } from "vitest";
import { accountWords, keyWords } from "../catalogue/effort-words.ts";
import { effortTerms, featureItems, statedTerms } from "./terms.ts";

// Synthetic READMEs: each holds one thing the readers look for.
describe("effortTerms", () => {
	it("finds the accounts, keys and services a README names, once each, as whole words", () => {
		const terms = effortTerms(
			"Create an account, then put your API key in `.env`. Needs Postgres and Docker. Log in with the token.",
		);
		expect(terms).toEqual({
			accounts: [
				{ term: "account", stance: "mentioned" },
				{ term: "log in", stance: "mentioned" },
			],
			keys: [
				{ term: "api key", stance: "mentioned" },
				{ term: "token", stance: "mentioned" },
				{ term: ".env", stance: "mentioned" },
			],
			services: [
				{ term: "postgres", stance: "required" },
				{ term: "docker", stance: "required" },
			],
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

	it("does not take the abbreviation env for a .env file, but does take a file or variables named with it", () => {
		expect(effortTerms("Create a virtual env first.").keys).toEqual([]);
		expect(effortTerms("Set the env vars.").keys).toEqual([
			{ term: ".env", stance: "mentioned" },
		]);
		expect(effortTerms("Copy it to .env.").keys).toEqual([
			{ term: ".env", stance: "mentioned" },
		]);
	});
});

describe("statedTerms", () => {
	const keys = ["api key", "token", ".env"];
	const services = ["docker", "redis"];
	const stanceOf = (text: string, terms: readonly string[], term: string) =>
		statedTerms(text, terms).find((found) => found.term === term)?.stance;

	it.each([
		"An optional GitHub token, kept only in your browser, raises the request limit.",
		"Put a GitHub token in the `GITHUB_TOKEN` environment variable for a higher request limit; it is read from there only.",
		"If you have a token, use it.",
		"It works without a token.",
		"No token is needed.",
		"A token is not required.",
		"## Optional: a token",
	])("%s: the token is optional", (text) => {
		expect(stanceOf(text, keys, "token")).toBe("optional");
	});

	const everyTerm = [...keyWords, ...accountWords];
	const stances = (text: string) =>
		statedTerms(text, everyTerm).map(
			({ term, stance }) => `${term}: ${stance}`,
		);

	it.each([
		[
			"It works on files you already have: it never calls the service with anyone's API key.",
			["api key: optional"],
		],
		["The tool never uses a token.", ["token: optional"]],
		["It does not use an API key.", ["api key: optional"]],
		[
			"This app doesn't use a token or an account.",
			["token: optional", "account: optional"],
		],
		["It doesn't ask for an API key.", ["api key: optional"]],
		["The tool does not require an api key.", ["api key: optional"]],
		["There are no API keys and no logins.", ["api keys: optional"]],
		["It never stores an API key.", ["api key: optional"]],
		// A negated need, with the term a few words after it, in the shape of real READMEs
		[
			"Fetches live exchange rates without requiring an API key.",
			["api key: optional"],
		],
		["It runs without needing a token.", ["token: optional"]],
		["Tracks bookmarks without an account.", ["account: optional"]],
		["It works without any API key.", ["api key: optional"]],
		[
			"It requires no ElevenLabs account or API key.",
			["api key: optional", "account: optional"],
		],
		[
			"It needs no exchange account, API keys, database or downloads.",
			["api keys: optional", "account: optional"],
		],
	])("%s: what the project does not use is not a need", (text, expected) => {
		expect(stances(text)).toEqual(expected);
	});

	it("takes a negated need for the term that follows it, and not for one that comes before it", () => {
		// the key is needed; it is the free plan that needs no card
		expect(
			stances(
				"Create one on the dashboard (the free plan needs no card): you need an API key.",
			),
		).toEqual(["api key: required"]);
		expect(stances("Set an API key. The free plan needs no card.")).toEqual([
			"api key: mentioned",
		]);
	});

	it("does not reach a term many words after the negated need", () => {
		expect(
			stances(
				"It needs no setup beyond the one step of installing the package from the registry and then you need an API key.",
			),
		).toEqual(["api key: required"]);
	});

	it.each([
		["Do not commit your API key.", ["api key: mentioned"]],
		["Don't share your token with anyone.", ["token: mentioned"]],
		[
			"Never commit your .env file or your API key.",
			["api key: mentioned", ".env: mentioned"],
		],
		["Do not use the production API key in tests.", ["api key: mentioned"]],
	])(
		"%s: an instruction about a key that exists is still a need",
		(text, expected) => {
			expect(stances(text)).toEqual(expected);
		},
	);

	it.each([
		"works out what kind of project it is (a web app, a game, a Docker image, hardware)",
		"shipshape detects web apps, bots and Docker images.",
		"It recognises Docker images and npm packages.",
	])("%s: docker is in a list of the things it handles", (text) => {
		expect(stanceOf(text, services, "docker")).toBe("listed");
	});

	it.each([
		"Requires Docker.",
		"You need Docker running.",
		"Docker is required.",
		"You'll need to install Docker first.",
	])("%s: docker is required", (text) => {
		expect(stanceOf(text, services, "docker")).toBe("required");
	});

	it("a mention that says nothing either way is only mentioned", () => {
		expect(stanceOf("Run it with Docker.", services, "docker")).toBe(
			"mentioned",
		);
		expect(stanceOf("Put your token in .env.", keys, "token")).toBe(
			"mentioned",
		);
	});

	it("one plain mention outweighs an optional one elsewhere", () => {
		const text =
			"Set the token in .env.\n\nThe token is optional for the demo.";
		expect(stanceOf(text, keys, "token")).toBe("mentioned");
	});

	it("a clause that says required wins over a plain mention", () => {
		expect(
			stanceOf(
				"Docker is used here.\n\nDocker is required.",
				services,
				"docker",
			),
		).toBe("required");
	});

	it("each term has its own clauses: an optional token beside a required service", () => {
		const text = "A token is optional. Requires Docker.";
		expect(statedTerms(text, [...keys, ...services])).toEqual([
			{ term: "token", stance: "optional" },
			{ term: "docker", stance: "required" },
		]);
	});

	it("reads a code line as its own clause", () => {
		const text =
			"Setup:\n\n```\nexport GITHUB_TOKEN=abc\n```\n\nThis is optional.";
		expect(stanceOf(text, keys, "token")).toBe("mentioned");
	});

	it("keeps the order of the list it was given, and finds whole words only", () => {
		expect(
			statedTerms("The tokenizer uses redis, then docker.", services).map(
				(found) => found.term,
			),
		).toEqual(["docker", "redis"]);
		expect(statedTerms("The tokenizer.", keys)).toEqual([]);
	});

	it("is empty for no text", () => {
		expect(statedTerms("", keys)).toEqual([]);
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

	it.each([
		"## Issues, Bugs, Features",
		"## Feature requests",
		"## Planned features",
		"## Upcoming features",
		"## Missing features",
		"## Roadmap and future features",
		"## Bugs and feature ideas",
	])(
		"does not take %s: it is about reporting or planning, not what the project does",
		(heading) => {
			expect(
				featureItems(
					`${heading}\n\n- Tell us by creating an issue\n- Open a pull request\n`,
				),
			).toEqual([]);
		},
	);

	it("still finds the real list after a reporting section with a feature word in its heading", () => {
		expect(
			featureItems(
				"## Issues, Bugs, Features\n\n- Open an issue\n\n## Features\n\n- Draw shapes\n",
			),
		).toEqual(["Draw shapes"]);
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
