import { describe, expect, it } from "vitest";
import type { ReadmeLink } from "../model/readme.ts";
import { summariseReadme } from "./readme.ts";
import {
	isDocsHeading,
	linksInSection,
	pointsToSteps,
	pointsToUsage,
	stepsPointer,
	usagePointer,
} from "./readme-pointers.ts";

// Every README here is hand-made (synthetic).
const linkTo = (url: string, text = "x"): ReadmeLink => ({
	url,
	text,
	bare: false,
});

describe("the heading a link sits under", () => {
	const sections = (markdown: string) =>
		summariseReadme(markdown).links.map((link) => [link.text, link.section]);

	it("is the nearest heading above it, from Markdown, references and HTML", () => {
		expect(
			sections(
				[
					"[top](https://a.example/)",
					"",
					"# Title",
					"",
					"[a](https://a.example/)",
					"",
					"## Setup",
					"",
					"[b](https://b.example/) and [c][ref]",
					"",
					'<h2>Usage</h2>\n\n<a href="https://d.example/">d</a>',
					"",
					"[e](https://e.example/)",
					"",
					"[ref]: https://c.example/",
				].join("\n"),
			),
		).toEqual([
			["top", undefined],
			["a", "Title"],
			["b", "Setup"],
			["c", "Setup"],
			["d", "Usage"],
			["e", "Usage"],
		]);
	});

	it("is left out for a link above every heading", () => {
		const [first] = summariseReadme("[a](https://a.example/)\n\n# T\n").links;
		expect(first).toEqual({
			url: "https://a.example/",
			text: "a",
			bare: false,
		});
	});

	it("is the heading of an embedded video's place", () => {
		const links = summariseReadme(
			'# T\n\n## Demo\n\n<video src="https://v.example/a.mp4"></video>\n',
		).links;
		expect(links).toMatchObject([{ text: "video", section: "Demo" }]);
	});
});

describe("pointsToSteps", () => {
	it.each([
		["a relative file", linkTo("docs/setup.md")],
		["a file from the root", linkTo("/dev-docs/development.md")],
		["a folder", linkTo("./dev-docs/")],
		["a file with no extension", linkTo("INSTALL")],
		["a reStructuredText page", linkTo("docs/setup.rst")],
		["an HTML page with a query", linkTo("docs/setup.html?plain=1")],
		["a file on GitHub", linkTo("https://github.com/o/r/blob/main/SETUP.md")],
		["a folder on GitHub", linkTo("https://github.com/o/r/tree/main/docs")],
		["a wiki", linkTo("https://github.com/o/r/wiki")],
		[
			"a docs word in the text",
			linkTo("https://x.example/a", "Our documentation"),
		],
		["a guide", linkTo("https://x.example/a", "setup guide")],
		["guides, in the plural", linkTo("https://x.example/a", "the guides")],
		["tutorials", linkTo("https://x.example/a", "Tutorials")],
		["manuals", linkTo("https://x.example/a", "user manuals")],
	])("%s is a pointer", (_name, link) => {
		expect(pointsToSteps(link)).toBe(true);
	});

	it.each([
		["a tool", linkTo("https://nodejs.org/", "Node.js")],
		["a place in the README", linkTo("#usage", "usage")],
		["an email address", linkTo("mailto:a@b.example", "write to us")],
		["a picture", linkTo("docs/setup.png")],
		["the license", linkTo("LICENSE")],
		[
			"the license on GitHub",
			linkTo("https://github.com/o/r/blob/main/LICENSE"),
		],
		["the license as Markdown", linkTo("./LICENSE.md")],
		["the changelog", linkTo("docs/CHANGELOG.md")],
		["the code of conduct", linkTo("CODE_OF_CONDUCT.md")],
		["the credits", linkTo("docs/CREDITS.md", "Credits")],
		["the privacy policy", linkTo("docs/PRIVACY.md", "Privacy")],
		["the terms of service", linkTo("docs/terms-of-service.md", "Terms")],
		["the acknowledgements", linkTo("ACKNOWLEDGEMENTS.md")],
		["the architecture notes", linkTo("docs/ARCHITECTURE.md", "Architecture")],
		["the roadmap", linkTo("ROADMAP.md", "Roadmap")],
		["a source file", linkTo("context/AppContext.tsx", "AppContext")],
		["a header file", linkTo("include/si/datatypes.h", "<si/datatypes.h>")],
		["a video", linkTo("docs/demo.mp4?raw=1")],
		["a repository's front page", linkTo("https://github.com/o/r", "the repo")],
		["a protocol-relative address", linkTo("//x.example/docs")],
	])("%s is not", (_name, link) => {
		expect(pointsToSteps(link)).toBe(false);
	});
});

describe("linksInSection and stepsPointer", () => {
	const summary = summariseReadme(
		[
			"# T",
			"",
			"## Install",
			"",
			"[Node](https://nodejs.org/)",
			"",
			"### On Windows",
			"",
			"See [the guide](docs/windows.md).",
			"",
			"## Usage",
			"",
			"See [the docs](docs/usage.md).",
		].join("\n"),
	);
	const install = summary.sections[1];
	if (install === undefined) throw new Error("no section");

	it("takes the links of the section and of its subsections, not of the next section", () => {
		expect(linksInSection(summary, install).map((link) => link.text)).toEqual([
			"Node",
			"the guide",
		]);
	});

	it("finds the first link that sends the reader elsewhere for the steps", () => {
		expect(stepsPointer(summary, install)?.url).toBe("docs/windows.md");
	});

	it("has none for a section that is not in the README's list", () => {
		const stranger = { ...install };
		expect(linksInSection(summary, stranger)).toEqual([]);
		expect(stepsPointer(summary, stranger)).toBeUndefined();
	});
});

describe("isDocsHeading", () => {
	it.each([
		"Documentation",
		"Docs",
		"User guide",
		"Guides",
		"Tutorials",
		"Wiki",
		"Quickstart",
		"Quick start",
		"Getting Started",
		"📚 Documentation",
	])("%s is", (heading) => {
		expect(isDocsHeading(heading)).toBe(true);
	});

	it.each(["Installation", "Usage", "License", "Contributing", "Documents"])(
		"%s is not",
		(heading) => {
			expect(isDocsHeading(heading)).toBe(false);
		},
	);
});

describe("pointsToUsage", () => {
	it.each([
		[
			"a site with words",
			linkTo("https://py.contrails.org", "py.contrails.org"),
		],
		["a page of its own", linkTo("https://x.example/details", "Full details")],
		["a file worded as docs", linkTo("docs/CLI.md", "reference")],
	])("%s is a pointer", (_name, link) => {
		expect(pointsToUsage(link)).toBe(true);
	});

	it.each([
		["a badge, which has no words", linkTo("https://x.example/ci", "")],
		["a place in the README", linkTo("#usage", "usage")],
		["an email address", linkTo("mailto:a@b.example", "write to us")],
		["the license", linkTo("https://x.example/LICENSE", "license")],
		[
			"the changelog",
			linkTo("https://github.com/o/r/blob/main/CHANGELOG.md", "changes"),
		],
		[
			"the credits",
			linkTo("https://github.com/o/r/blob/main/docs/CREDITS.md", "Credits"),
		],
		["the privacy policy", linkTo("https://x.example/privacy", "Privacy")],
		["a picture of the repository", linkTo("docs/shot.png", "shot")],
	])("%s is not", (_name, link) => {
		expect(pointsToUsage(link)).toBe(false);
	});
});

describe("usagePointer", () => {
	const section = (markdown: string) => {
		const summary = summariseReadme(markdown);
		const found = summary.sections[1];
		if (found === undefined) throw new Error("no section");
		return { summary, found };
	};

	it("takes a link worded as instructions before an earlier one, in any section", () => {
		const { summary, found } = section(
			"# T\n\n## Getting Started\n\n[Releases](https://x.example/releases) and the [docs](https://x.example/docs).\n",
		);
		expect(usagePointer(summary, found)?.url).toBe("https://x.example/docs");
	});

	it("takes the first link with words in a usage or documentation section", () => {
		for (const heading of ["Usage", "Documentation", "Guides"]) {
			const { summary, found } = section(
				`# T\n\n## ${heading}\n\nSee [the reference](https://x.example/ref).\n`,
			);
			expect(usagePointer(summary, found)?.url, heading).toBe(
				"https://x.example/ref",
			);
		}
	});

	it("takes no link of another kind in a quick start section", () => {
		const { summary, found } = section(
			"# T\n\n## Quickstart\n\n[Releases](https://x.example/releases)\n",
		);
		expect(usagePointer(summary, found)).toBeUndefined();
	});
});
