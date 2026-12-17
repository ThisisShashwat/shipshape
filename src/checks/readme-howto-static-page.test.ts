// Synthetic: a README that tells the reader to open index.html, on a repository that is a page with
// nothing to install. Every README is hand-made, in the shape of small static sites' READMEs.
import { describe, expect, it } from "vitest";
import type { Facts } from "../model/facts.ts";
import type { ProjectType } from "../model/project-type.ts";
import { readmeHowtoChecks } from "./readme-howto.ts";
import { contextOf, read, readmeOf, repoFacts, treeOf } from "./test-facts.ts";

const typed = (...chosen: ProjectType[]): Facts["types"] => ({
	detected: chosen,
	chosen,
	overridden: true,
	signals: [],
	confidence: "high",
});

const setup = (
	markdown: string,
	paths: string[] = ["README.md", "index.html", "style.css", "app.js"],
	types: ProjectType[] = ["web-app"],
) => {
	const check = readmeHowtoChecks["README-SETUP"];
	if (!check) throw new Error("no check README-SETUP");
	return check(
		contextOf({
			repo: read(repoFacts()),
			tree: read(treeOf(...paths)),
			readme: readmeOf(markdown),
			types: typed(...types),
		}),
	);
};

const runLocally = [
	"# Everbloom",
	"",
	"A small page with a flower that grows as you scroll.",
	"",
	"## Features",
	"",
	"A page that grows a flower, with no libraries.",
	"",
	"## Run locally",
	"",
	"Open `index.html` in a modern browser.",
	"",
	"## Stack",
	"",
	"Plain HTML, CSS and JavaScript.",
].join("\n");

describe("README-SETUP on a page that opens from its own files", () => {
	it("is met by a README that says to open index.html, and says why there is nothing to show", () => {
		const result = setup(runLocally);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("opens from its own files"),
			evidence: [
				expect.objectContaining({
					label: "How it is started",
					value: "Open `index.html` in a modern browser.",
				}),
				expect.objectContaining({ label: "Files" }),
			],
		});
	});

	it.each([
		"Double-click `index.html` to start it.",
		"Just open index.html in your browser.",
		"Simply open the index.html file.",
		"Open the file `demo/index.html` in any browser.",
		"Opening index.html shows the page.",
		"Open up index.html and play.",
	])("is met by the sentence %s", (sentence) => {
		const result = setup(`# Page\n\nA page.\n\n## Usage\n\n${sentence}\n`);
		expect(result.kind).toBe("met");
	});

	it("is met when the README also gives another way, such as a local server", () => {
		const result = setup(
			"# Lantern\n\nA tool.\n\n## Run locally\n\nOpen `index.html` in a browser, or serve the folder with any static server.\n",
		);
		expect(result.kind).toBe("met");
	});

	it("is not met when the repository has a package to install", () => {
		for (const manifest of ["package.json", "requirements.txt"]) {
			const result = setup(runLocally, ["README.md", "index.html", manifest]);
			expect(result.kind, manifest).not.toBe("met");
		}
	});

	it("is not met when there is no index.html at the top", () => {
		expect(setup(runLocally, ["README.md", "docs/index.html"]).kind).not.toBe(
			"met",
		);
		expect(setup(runLocally, ["README.md", "main.py"]).kind).not.toBe("met");
	});

	it.each([
		"Open an issue if index.html is missing.",
		"Open the project website in a compatible browser.",
		"Edit index.html in your editor.",
		"Our index.html is the home page.",
	])(
		"is not met by %s, which does not tell the reader to open a page",
		(sentence) => {
			const result = setup(`# Page\n\nA page.\n\n## About\n\n${sentence}\n`);
			expect(result.kind).not.toBe("met");
		},
	);

	it("still reads a README that has a set-up section before anything else", () => {
		const result = setup(
			"# Page\n\nA page.\n\n## Installation\n\n1. Download the zip.\n2. Unzip it.\n\nOpen `index.html` in a browser.\n",
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining('The section "Installation"'),
		});
	});
});
