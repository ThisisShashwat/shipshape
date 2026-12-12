import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ReadmeSummary, SectionKind } from "../model/readme.ts";
import { summariseReadme } from "./readme.ts";

/** The README text of a recorded fixture, as the client reads it. */
function recordedReadme(folder: string): string {
	const file = new URL(
		`../../fixtures/${folder}/03-readme.json`,
		import.meta.url,
	);
	return (JSON.parse(readFileSync(file, "utf8")) as { body: string }).body;
}

/** The numbers and names a rule reads, short enough to check by eye. */
function digest(summary: ReadmeSummary) {
	const headingsOf = (kind: SectionKind) =>
		summary.sections
			.filter((section) => section.kinds.includes(kind))
			.map((section) => section.heading);
	return {
		title: summary.title,
		headings: summary.headings.length,
		firstParagraphWords: summary.firstParagraphWords,
		proseWords: summary.proseWords,
		listItems: summary.listItems,
		codeBlocks: summary.codeBlocks.length,
		runCommands: summary.runCommands.length,
		images: summary.images.length,
		badges: summary.images.filter((image) => image.badge).length,
		htmlImages: summary.images.filter((image) => image.html).length,
		links: summary.links.length,
		setup: headingsOf("setup"),
		run: headingsOf("run"),
		what: headingsOf("what"),
		controls: headingsOf("controls"),
	};
}

describe("summariseReadme template match (recorded READMEs)", () => {
	it("recognises the unchanged Create React App text and nothing else", () => {
		const match = summariseReadme(
			recordedReadme("FIXITPIXEL__Trendify"),
		).template;
		expect(match).toEqual({
			id: "create-react-app",
			name: "Create React App",
			overlap: 1,
			distinctiveLines: 23,
			ownProseWords: 0,
		});
	});

	it("recognises the starter text under the author's own lines", () => {
		const match = summariseReadme(
			recordedReadme("Yogesh-9680__Todo-app"),
		).template;
		expect(match).toMatchObject({
			id: "create-react-app",
			distinctiveLines: 10,
			ownProseWords: 19,
		});
		expect(match?.overlap).toBeCloseTo(0.802, 3);
	});

	it.each([
		"Durburz__interphase",
		"pod4g__hiper",
		"ramazancetinkaya__snake-game",
		"ednanf__react-swiftstacks",
		"SydX-pages__tuido",
	])("finds no starter in %s", (folder) => {
		expect(summariseReadme(recordedReadme(folder)).template).toBeUndefined();
	});
});

describe("summariseReadme (recorded READMEs)", () => {
	it("Durburz/interphase: one heading, prose, two Markdown images", () => {
		expect(
			digest(summariseReadme(recordedReadme("Durburz__interphase"))),
		).toEqual({
			title: "interphase",
			headings: 1,
			firstParagraphWords: 33,
			proseWords: 112,
			listItems: 0,
			codeBlocks: 0,
			runCommands: 0,
			images: 2,
			badges: 0,
			htmlImages: 0,
			links: 2,
			setup: [],
			run: [],
			what: [],
			controls: [],
		});
	});

	it("pod4g/hiper: a language switcher, HTML logo and badges, shell commands with flags", () => {
		const summary = summariseReadme(recordedReadme("pod4g__hiper"));
		expect(summary.firstParagraph).toBe(
			"🚀 A statistical analysis tool for performance testing",
		);
		expect(digest(summary)).toEqual({
			title: "Hiper",
			headings: 12,
			firstParagraphWords: 7,
			proseWords: 403,
			listItems: 12,
			codeBlocks: 6,
			runCommands: 8,
			images: 6,
			badges: 3,
			htmlImages: 4,
			links: 3,
			setup: ["Install"],
			run: ["Usage"],
			what: [],
			controls: [],
		});
		expect(summary.images.filter((image) => image.localPath)).toEqual([]);
	});

	it("ramazancetinkaya/snake-game: contents, controls, numbered install steps", () => {
		const summary = summariseReadme(
			recordedReadme("ramazancetinkaya__snake-game"),
		);
		expect(digest(summary)).toEqual({
			title: "Snake Game",
			headings: 16,
			firstParagraphWords: 14,
			proseWords: 683,
			listItems: 41,
			codeBlocks: 3,
			runCommands: 0,
			images: 8,
			badges: 8,
			htmlImages: 0,
			links: 28,
			// "2. Download as ZIP" is a step of the install written as a heading; "Controls" is how it is played.
			setup: ["Installation", "Prerequisites", "2. Download as ZIP"],
			run: ["Live Demo", "Controls and Shortcuts", "Usage"],
			what: ["About The Project"],
			controls: ["Controls and Shortcuts"],
		});
		const install = summary.sections.find((s) => s.heading === "Installation");
		expect(install).toMatchObject({ codeBlocks: 2, numberedItems: 7 });
	});

	it("ednanf/react-swiftstacks: a long API reference with little setup", () => {
		expect(
			digest(summariseReadme(recordedReadme("ednanf__react-swiftstacks"))),
		).toEqual({
			title: "react-swiftstacks",
			headings: 16,
			firstParagraphWords: 18,
			proseWords: 390,
			listItems: 36,
			codeBlocks: 4,
			runCommands: 0,
			images: 0,
			badges: 0,
			htmlImages: 0,
			links: 0,
			setup: ["Installation", "Quick Start"],
			run: ["Quick Start", "Usage Example"],
			what: [],
			controls: [],
		});
	});

	it("SydX-pages/tuido: seven words and a block of commands", () => {
		const summary = summariseReadme(recordedReadme("SydX-pages__tuido"));
		expect(digest(summary)).toEqual({
			title: "Intro",
			headings: 3,
			firstParagraphWords: 7,
			proseWords: 7,
			listItems: 0,
			codeBlocks: 1,
			runCommands: 7,
			images: 0,
			badges: 0,
			htmlImages: 0,
			links: 1,
			setup: [],
			run: ["Usage"],
			what: ["Intro"],
			controls: [],
		});
	});

	it("FIXITPIXEL/Trendify: the Create React App text has no code blocks", () => {
		expect(
			digest(summariseReadme(recordedReadme("FIXITPIXEL__Trendify"))),
		).toEqual({
			title: "Getting Started with Create React App",
			headings: 13,
			firstParagraphWords: 8,
			proseWords: 306,
			listItems: 0,
			codeBlocks: 0,
			runCommands: 0,
			images: 0,
			badges: 0,
			htmlImages: 0,
			links: 12,
			setup: [
				"Getting Started with Create React App",
				"npm run build",
				"npm run build fails to minify",
			],
			run: [
				"npm start",
				"npm run build",
				"npm run eject",
				"npm run build fails to minify",
			],
			what: [],
			controls: [],
		});
	});

	it("Yogesh-9680/Todo-app: starter text with the author's headings on top", () => {
		const summary = summariseReadme(recordedReadme("Yogesh-9680__Todo-app"));
		expect(digest(summary)).toEqual({
			title: "TodoTask-App",
			headings: 18,
			firstParagraphWords: 8,
			proseWords: 234,
			listItems: 0,
			codeBlocks: 0,
			runCommands: 0,
			images: 1,
			badges: 0,
			htmlImages: 0,
			links: 4,
			setup: [
				"Getting Started with Create React App",
				"npm run build",
				"Install All dependencies in frontend",
				"npm install",
				"Install All dependencies in backend",
				"npm install",
			],
			run: [
				"npm start",
				"npm run build",
				"npm run eject",
				"To run a backend",
				"npm start",
				"To run a frontend",
				"npm start",
			],
			what: [],
			controls: [],
		});
	});
});
