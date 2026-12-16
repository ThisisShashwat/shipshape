import { describe, expect, it } from "vitest";
import { summariseReadme } from "./readme.ts";

const noMentions = {
	controls: [],
	sideload: [],
	unsigned: [],
	flashing: [],
	demoLogin: [],
	emulator: [],
	env: [],
	origin: [],
};

describe("summariseReadme (synthetic READMEs)", () => {
	it("reads an empty README as nothing at all", () => {
		expect(summariseReadme("")).toEqual({
			headings: [],
			firstParagraphWords: 0,
			openingParagraphWords: 0,
			proseWords: 0,
			listItems: 0,
			sections: [],
			codeBlocks: [],
			runCommands: [],
			inlineCommands: { setup: [], run: [] },
			images: [],
			links: [],
			mentions: noMentions,
			settings: [],
			language: { english: true, words: 0, englishShare: 0 },
		});
		expect(summariseReadme("  \n\n \n").proseWords).toBe(0);
	});

	it("reads a title and badges as no prose", () => {
		const summary = summariseReadme(
			"# Tiny\n\n[![CI](https://github.com/o/r/actions/workflows/ci.yml/badge.svg)](https://github.com/o/r/actions)\n[![npm](https://img.shields.io/npm/v/tiny.svg)](https://npmjs.com/package/tiny)\n",
		);
		expect(summary.title).toBe("Tiny");
		expect(summary.firstParagraph).toBeUndefined();
		expect(summary.proseWords).toBe(0);
		expect(summary.images.map((image) => image.badge)).toEqual([true, true]);
		expect(summary.links).toHaveLength(2);
	});

	describe("the word badge in the address of a picture", () => {
		const badgeOf = (src: string) =>
			summariseReadme(`![x](${src})\n`).images[0]?.badge;

		// A real conference badge's README: every picture is named for it, in a folder of the repository.
		it.each([
			"assets/cyber_badge_full_3d_assembly.png",
			"images/badge-front.jpg",
			"docs/my_badge_photo.webp",
			"./badge.png",
		])("is the project's own picture when a file of it is named %s", (src) => {
			expect(badgeOf(src)).toBe(false);
		});

		it.each([
			"https://github.com/o/r/actions/workflows/ci.yml/badge.svg",
			"https://example.com/badge/build-passing.png",
			"badges/coverage.png",
			"docs/badge.svg",
			"coverage-badge.svg",
		])("is a status badge for %s", (src) => {
			expect(badgeOf(src)).toBe(true);
		});
	});

	// Found on a real plugin whose only picture was a "Join our Discord" banner, which passed the rule that
	// the README shows the project; and on 6 of the 467 saved READMEs with a picture that is not a badge.
	describe("a picture of a button for a gift, a chat or a live demo", () => {
		const badgeOf = (alt: string, src: string) =>
			summariseReadme(`![${alt}](${src})\n`).images[0]?.badge;

		it.each([
			"https://ko-fi.com/img/githubbutton_sm.svg",
			"https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png",
			"https://liberapay.com/assets/widgets/donate.svg",
			"https://developer.stackblitz.com/img/open_in_stackblitz.svg",
		])("is no picture of the project when it is hosted at %s", (src) => {
			expect(badgeOf("x", src)).toBe(true);
		});

		it.each([
			"Join our Discord",
			"Join us on Slack",
			"Download on Modrinth",
			"Download from CurseForge",
			"Get it on Google Play",
			"Support me on Ko-fi",
			"Buy me a coffee",
			"Donate",
			"Sponsor me",
			"Open in Gitpod",
		])("is a button when it says %j, in a file of the repository", (alt) => {
			expect(badgeOf(alt, "docs/images/button.webp")).toBe(true);
		});

		it.each([
			"Watch the showcase on YouTube",
			"Discord Desk Icon",
			"Screenshot of the download page",
			"The joint between the two parts",
			"Downloads folder after the first run",
			"A donation box in the game",
			"The menu",
		])("is a picture of the project when it says %j", (alt) => {
			expect(badgeOf(alt, "docs/images/shot.png")).toBe(false);
		});
	});

	it("takes the first real paragraph after the title, badges and pictures", () => {
		const summary = summariseReadme(
			[
				"# Shipwright",
				"",
				"[![Build](https://img.shields.io/badge/build-passing-green)](https://ci.example.com)",
				"",
				"![screenshot](docs/screen.png)",
				"",
				"[Demo](https://demo.example.com) | [Docs](https://docs.example.com)",
				"",
				"Shipwright turns a folder of notes into a small website you can share.",
				"",
				"A second paragraph that is not the first.",
			].join("\n"),
		);
		expect(summary.firstParagraph).toBe(
			"Shipwright turns a folder of notes into a small website you can share.",
		);
		expect(summary.firstParagraphWords).toBe(13);
		expect(summary.proseWords).toBe(13 + 8);
	});

	it("does not count headings, badges, link-only lines or code as prose", () => {
		const summary = summariseReadme(
			[
				"# Title",
				"## Install",
				"[Link one](https://a.example) · [Link two](https://b.example)",
				"https://pasted.example/just-a-link",
				"```sh",
				"npm install many words in a code block that must not count",
				"```",
				"Four words of prose.",
			].join("\n\n"),
		);
		expect(summary.proseWords).toBe(4);
	});

	it("counts list items and table text as prose", () => {
		const summary = summariseReadme(
			[
				"- one two three",
				"- four five",
				"",
				"| Part | Count |",
				"|---|---|",
				"| screws | 4 |",
			].join("\n"),
		);
		expect(summary.listItems).toBe(2);
		expect(summary.proseWords).toBe(5 + 2 + 2);
		expect(summary.firstParagraph).toBeUndefined();
	});

	it("reads an HTML-only README: heading, picture, text", () => {
		const summary = summariseReadme(
			'<h1 align="center">Cool App</h1>\n<p align="center"><img src="./docs/shot.png" alt="a shot" width="400"></p>\n<p align="center">A cool app that does cool things.</p>\n',
		);
		expect(summary.title).toBe("Cool App");
		expect(summary.firstParagraph).toBe("A cool app that does cool things.");
		expect(summary.images).toEqual([
			{
				src: "./docs/shot.png",
				alt: "a shot",
				badge: false,
				html: true,
				localPath: "docs/shot.png",
			},
		]);
	});

	it("takes the title from the top level the README uses", () => {
		expect(summariseReadme("## Only second level\n\ntext here now").title).toBe(
			"Only second level",
		);
		expect(summariseReadme("### Deep\n## Higher\n# Top\n## Other").title).toBe(
			"Top",
		);
	});

	it("reads Setext headings", () => {
		const summary = summariseReadme("My Project\n==========\n\nSub\n---\n");
		expect(summary.headings).toEqual([
			{ level: 1, text: "My Project" },
			{ level: 2, text: "Sub" },
		]);
	});

	it("keeps a table of contents out of the prose count but its links in the list", () => {
		const summary = summariseReadme(
			[
				"# App",
				"",
				"## Table of Contents",
				"",
				"- [Install](#install)",
				"- [Usage](#usage)",
				"",
				"## Install",
				"",
				"Run the installer.",
			].join("\n"),
		);
		expect(summary.proseWords).toBe(3);
		expect(summary.listItems).toBe(2);
		expect(summary.links.map((link) => link.url)).toEqual([
			"#install",
			"#usage",
		]);
	});

	it("counts the paragraphs that say what to do with files in a section and its subsections, and not the list items", () => {
		const summary = summariseReadme(
			[
				"# Lib",
				"",
				"## Installation",
				"",
				"Download the zip and copy the folder into libraries.",
				"",
				"### Notes",
				"",
				"Unzip it first, then drop the files in.",
				"",
				"- Download it and paste it",
				"",
				"## Usage",
				"",
				"Call begin.",
			].join("\n"),
		);
		const counts = Object.fromEntries(
			summary.sections.map((section) => [
				section.heading,
				section.installSentences,
			]),
		);
		expect(counts).toEqual({
			Lib: 2,
			Installation: 2,
			Notes: 1,
			Usage: 0,
		});
	});

	it("counts the paragraphs and list items that say to install through the store, subsections included, and not a table row", () => {
		const summary = summariseReadme(
			[
				"# Card",
				"",
				"## Installation",
				"",
				"Open HACS, search for Card and install it.",
				"",
				"### Marketplace",
				"",
				"- Open Settings > Marketplace and download it.",
				"",
				"| Store | Step |",
				"|---|---|",
				"| HACS | install it |",
				"",
				"## Usage",
				"",
				"Make sure HACS is installed.",
			].join("\n"),
		);
		const counts = Object.fromEntries(
			summary.sections.map((section) => [
				section.heading,
				section.storeInstalls,
			]),
		);
		expect(counts).toEqual({
			Card: 2,
			Installation: 2,
			Marketplace: 1,
			Usage: 0,
		});
	});

	it("builds sections with their code blocks, numbered steps and words", () => {
		const summary = summariseReadme(
			[
				"# App",
				"",
				"## Installation",
				"",
				"1. Clone it",
				"2. Install it",
				"",
				"```sh",
				"npm install",
				"```",
				"",
				"### Troubleshooting",
				"",
				"Delete node_modules and try again.",
				"",
				"## Usage",
				"",
				"```sh",
				"npm start",
				"```",
			].join("\n"),
		);
		expect(summary.sections).toEqual([
			{
				heading: "App",
				level: 1,
				kinds: [],
				words: 2 + 2 + 5,
				codeBlocks: 2,
				numberedItems: 2,
				bulletItems: 0,
				tableRows: 0,
				installSentences: 0,
				storeInstalls: 0,
			},
			{
				heading: "Installation",
				level: 2,
				kinds: ["setup"],
				words: 2 + 2 + 5,
				codeBlocks: 1,
				numberedItems: 2,
				bulletItems: 0,
				tableRows: 0,
				installSentences: 0,
				storeInstalls: 0,
			},
			{
				heading: "Troubleshooting",
				level: 3,
				kinds: [],
				words: 5,
				codeBlocks: 0,
				numberedItems: 0,
				bulletItems: 0,
				tableRows: 0,
				installSentences: 0,
				storeInstalls: 0,
			},
			{
				heading: "Usage",
				level: 2,
				kinds: ["run"],
				words: 0,
				codeBlocks: 1,
				numberedItems: 0,
				bulletItems: 0,
				tableRows: 0,
				installSentences: 0,
				storeInstalls: 0,
			},
		]);
		expect(summary.codeBlocks).toEqual([
			{ lang: "sh", text: "npm install", section: "Installation" },
			{ lang: "sh", text: "npm start", section: "Usage" },
		]);
		expect(summary.runCommands).toEqual(["npm start"]);
	});

	it("reads an embedded video as a link with the text video, in a block, a table and a list", () => {
		const summary = summariseReadme(
			[
				'<video src="https://github.com/user-attachments/assets/aaaa" controls></video>',
				"",
				'<video controls><source src="https://example.com/demo.mp4" type="video/mp4"></video>',
				"",
				"| Demo | Notes |",
				"|---|---|",
				'| <video src="https://example.com/in-table.mp4"></video> | a table |',
				"",
				'- a step <video src="https://example.com/in-list.mp4"></video>',
				"",
				'<audio><source src="https://example.com/song.mp3"></audio>',
			].join("\n"),
		);
		expect(
			summary.links.filter((link) => link.text === "video").map((l) => l.url),
		).toEqual([
			"https://github.com/user-attachments/assets/aaaa",
			"https://example.com/demo.mp4",
			"https://example.com/in-table.mp4",
			"https://example.com/in-list.mp4",
		]);
		expect(summary.links.every((link) => !link.bare)).toBe(true);
	});

	it("keeps a bullet list out of the numbered steps", () => {
		const summary = summariseReadme("## Setup\n\n- a\n- b\n\n3. c\n");
		expect(summary.sections[0]?.numberedItems).toBe(1);
		expect(summary.listItems).toBe(3);
	});

	it("reads images and links from Markdown, references and HTML", () => {
		const summary = summariseReadme(
			[
				"![shot](docs/a%20b.png)",
				"",
				"![ref image][pic]",
				"",
				"See the [demo][d] and [docs](https://docs.example.com) or <https://auto.example.com> or www.example.org/x.",
				"",
				'<a href="https://html.example.com">html link</a> <img src="/assets/c.png">',
				"",
				"[pic]: https://example.com/pic.png",
				"[d]: https://demo.example.com",
			].join("\n"),
		);
		expect(summary.images).toEqual([
			{
				src: "docs/a%20b.png",
				alt: "shot",
				badge: false,
				html: false,
				localPath: "docs/a b.png",
			},
			{
				src: "https://example.com/pic.png",
				alt: "ref image",
				badge: false,
				html: false,
			},
			{
				src: "/assets/c.png",
				alt: "",
				badge: false,
				html: true,
				localPath: "assets/c.png",
			},
		]);
		expect(summary.links).toEqual([
			{ url: "https://demo.example.com", text: "demo", bare: false },
			{ url: "https://docs.example.com", text: "docs", bare: false },
			{
				url: "https://auto.example.com",
				text: "https://auto.example.com",
				bare: true,
			},
			{
				url: "http://www.example.org/x",
				text: "www.example.org/x",
				bare: true,
			},
			{
				url: "https://html.example.com",
				text: "html link",
				bare: false,
			},
		]);
	});

	it("finds the terms the rules look for", () => {
		const summary = summariseReadme(
			[
				"# Game",
				"",
				"Use WASD or the arrow keys. Put your API key in `.env`.",
				"This is based on the tutorial. On a Mac, bypass Gatekeeper first.",
				"Sideload the APK with adb install. Flash it with the bootsel button.",
				"Open it in an emulator. Use the demo account to look around.",
			].join("\n"),
		);
		expect(summary.mentions).toEqual({
			controls: ["wasd", "arrow keys"],
			sideload: ["sideload", "adb install"],
			unsigned: ["gatekeeper"],
			flashing: ["flash", "bootsel"],
			demoLogin: ["demo account"],
			emulator: ["emulator"],
			env: [".env", "api key"],
			origin: ["based on"],
		});
	});

	it("tells a key the README calls optional from one it only mentions", () => {
		const summary = summariseReadme(
			[
				"# Tool",
				"",
				"Put your API key in `.env`; it is required.",
				"An optional GitHub token raises the request limit.",
			].join("\n"),
		);
		expect(summary.settings).toEqual([
			{ term: ".env", stance: "mentioned" },
			{ term: "api key", stance: "mentioned" },
			{ term: "token", stance: "optional" },
		]);
		expect(summary.mentions.env).toEqual([".env", "api key", "token"]);
	});

	it("does not take a language switcher or a row of links for the first paragraph", () => {
		const summary = summariseReadme(
			[
				"**English** | [中文](./README.zh.md)",
				"",
				"[Demo](https://demo.example.com) · [Docs](https://docs.example.com) · Blog",
				"",
				"A tool that turns notes into a site.",
			].join("\n"),
		);
		expect(summary.firstParagraph).toBe("A tool that turns notes into a site.");
		expect(summary.proseWords).toBe(8);
	});

	describe("an HTML table at the top", () => {
		const badgeTable = [
			"<table>",
			"  <tr><td>Documentation</td><td><a href='https://docs.example.com'><img src='https://img.example.com/docs.svg'/></a></td></tr>",
			"  <tr><td>Continuous integration</td><td><a href='https://ci.example.com'><img src='https://img.example.com/ci.svg'/></a></td></tr>",
			"</table>",
		].join("\n");

		it("does not take the labels of a table of badges for the opening paragraphs", () => {
			const summary = summariseReadme(
				[
					badgeTable,
					"",
					"## The Example Language",
					"",
					"Example is a small language for teaching how compilers work, with a tiny standard library.",
				].join("\n"),
			);
			expect(summary.firstParagraph).toBe(
				"Example is a small language for teaching how compilers work, with a tiny standard library.",
			);
			expect(summary.firstParagraphWords).toBe(15);
		});

		it("counts the rows of the table as the rows of a table, once for each row", () => {
			const summary = summariseReadme(
				[badgeTable, "", "## Install", "", badgeTable].join("\n"),
			);
			const install = summary.sections.find(
				(section) => section.heading === "Install",
			);
			expect(install?.tableRows).toBe(2);
		});

		it("still reads a cell with a sentence of its own, beside a logo, as the opening", () => {
			const summary = summariseReadme(
				"<table><tr><td><img src='logo.png'></td><td>A command line tool that renames photos by the date they were taken.</td></tr></table>",
			);
			expect(summary.firstParagraphWords).toBe(13);
			expect(summary.openingParagraphWords).toBe(13);
		});
	});

	describe("headings drawn as pictures", () => {
		// Synthetic, in the shape of a README whose section titles are images with alt text.
		const drawn = [
			"<h1 align='center'><picture><img src='logo.png' alt='Pocket Planner'></picture></h1>",
			"",
			"Pocket Planner keeps a weekly plan on your desktop, with a reminder for each task.",
			"",
			"<h2><picture><source srcset='dark.png'><img src='install.png' alt='Installation'></picture></h2>",
			"",
			"Download the zip from the releases page and unpack it.",
			"",
			"<h2><picture><img src='how.png' alt='How to run'></picture></h2>",
			"",
			"1. Unpack the archive.",
			"2. Run `Planner.exe`.",
		].join("\n");

		it("reads the alt text as the heading, so the sections have their names and kinds", () => {
			const summary = summariseReadme(drawn);
			expect(summary.sections.map((section) => section.heading)).toEqual([
				"Pocket Planner",
				"Installation",
				"How to run",
			]);
			expect(
				summary.sections.find((section) => section.heading === "Installation")
					?.kinds,
			).toContain("setup");
		});
	});

	describe("commands written in running text", () => {
		const inline = (markdown: string) =>
			summariseReadme(markdown).inlineCommands;

		it("reads inline code in a list, as a README that gives its steps in bullets does", () => {
			expect(
				inline(
					"## Usage\n\n- Install Python\n- Run `python -m pip install -r requirements.txt`\n- Run `python -m tool.main`\n",
				),
			).toEqual({
				setup: ["python -m pip install -r requirements.txt"],
				run: ["python -m tool.main"],
			});
		});

		it("reads commands in double quotes, straight or curly, and a list item that is only a command", () => {
			expect(
				inline(
					'## Installation\n\n- Just use "pip install hcai" on your terminal.\n- Then run “hcai”.\n- pip install -r requirements.txt\n- Run it via "py -m hcai.main"\n',
				),
			).toEqual({
				setup: ["pip install hcai", "pip install -r requirements.txt"],
				run: ["py -m hcai.main"],
			});
		});

		it("does not take a chat command, a path or a flag in running text for a command", () => {
			expect(
				inline(
					"Type `/help` or `/use claude`, pass `--verbose`, see `./docs/a.md`, press `Ctrl+C`.\n",
				),
			).toEqual({ setup: [], run: [] });
		});

		it("takes a prompt off and ignores a comment, and says each command once", () => {
			expect(
				inline(
					"Run `$ npm install` first, then `npm install` again, `# npm i`.\n",
				),
			).toEqual({ setup: ["npm install"], run: [] });
		});

		it("reads a code span that runs over several lines one line at a time", () => {
			const found = inline(
				"## Quick Start\n\n`git clone https://example.org/o/tool.git &&\ncd tool &&\ncp .env.example .env &&\nnpm install &&\nnpm start`\n",
			);
			expect(found.setup).toEqual([
				"git clone https://example.org/o/tool.git &&",
				"npm install &&",
			]);
			expect(found.run).toEqual(["npm start"]);
		});

		it("does not look inside code blocks, which have their own reading", () => {
			expect(inline("```sh\nnpm install\n```\n")).toEqual({
				setup: [],
				run: [],
			});
		});

		it("leaves out a sentence that is long, even if it begins with a command", () => {
			expect(
				inline(
					`- npm install ${"and then some more words about it ".repeat(5)}\n`,
				),
			).toEqual({ setup: [], run: [] });
		});
	});

	describe("a tagline written as a subtitle", () => {
		const tagline = (markdown: string) => summariseReadme(markdown).tagline;

		it("is a sentence in the heading right under the title, badges and pictures aside", () => {
			expect(tagline("# T\n\n### Lists every open meetup.\n")).toBe(
				"Lists every open meetup.",
			);
			expect(
				tagline(
					"# T\n\n![b](https://img.shields.io/badge/a-b-c)\n\n## Lists every open meetup.\n",
				),
			).toBe("Lists every open meetup.");
			expect(
				tagline(
					'<h1 align="center">T</h1>\n<h3 align="center">Lists meetups.</h3>\n',
				),
			).toBe("Lists meetups.");
		});

		it("is a long subtitle in HTML under an HTML title, with no full stop", () => {
			const header =
				'<div>\n  <img src="icon.png" alt="icon" />\n  <div>\n    <h1>Metro</h1>\n    <h3>A Material Design music client for Android and desktop</h3>\n  </div>\n</div>\n';
			expect(tagline(header)).toBe(
				"A Material Design music client for Android and desktop",
			);
			expect(
				tagline(
					'<h1 align="center">T</h1>\n\n<h2 align="center">Lists every open meetup in Norway</h2>\n',
				),
			).toBe("Lists every open meetup in Norway");
		});

		it("is not a short HTML subtitle, a Markdown one with no full stop, or one as high as the title", () => {
			expect(
				tagline("<h1>Metro</h1>\n<h3>Features and more</h3>\n"),
			).toBeUndefined();
			expect(
				tagline("# T\n\n### Lists every open meetup in Norway\n"),
			).toBeUndefined();
			expect(
				tagline("<h1>T</h1>\n<h1>Lists every open meetup in Norway</h1>\n"),
			).toBeUndefined();
			expect(
				tagline("# T\n\n<h3>Lists every open meetup in Norway</h3>\n"),
			).toBeUndefined();
		});

		it("is not a heading that is a label, or one further down, or one with no title above it", () => {
			expect(tagline("# T\n\n### To self host:\n")).toBeUndefined();
			expect(tagline("# T\n\n### Features\n")).toBeUndefined();
			expect(
				tagline("# T\n\nText.\n\n### Lists every meetup.\n"),
			).toBeUndefined();
			expect(tagline("### Lists every open meetup.\n")).toBeUndefined();
			expect(tagline("")).toBeUndefined();
		});

		it("does not stop the opening at a heading that is a language, so a README with translations still has one", () => {
			const readme = (heading: string) =>
				`# T\n\n\`tool\`\n\n[English](#english) | [中文](#中文)\n\n## ${heading}\n\n${"word ".repeat(9)}\n`;
			for (const heading of ["English", "Español", "English 🇬🇧", "简体中文"]) {
				expect(summariseReadme(readme(heading)).openingParagraphWords).toBe(9);
			}
			// A heading that only begins with a language is a section.
			expect(
				summariseReadme(readme("English grammar")).openingParagraphWords,
			).toBe(1);
		});

		it("is not a section heading, so the paragraph after it is still the opening", () => {
			expect(
				summariseReadme(
					`# T\n\n### Lists every meetup.\n\n${"word ".repeat(9)}\n\n## Why\n\nMore.\n`,
				).openingParagraphWords,
			).toBe(9);
		});
	});

	describe("the opening paragraphs", () => {
		const opening = (markdown: string) =>
			summariseReadme(markdown).openingParagraphWords;

		it("is the longest of the first paragraphs after the title and before the first section", () => {
			expect(
				opening(
					"# Tool\n\n**Try it live:** [https://x.example/](https://x.example/)\n\nI built this tool for the jam, to sort notes into a weekly digest.\n\n## Why\n\nA very long section with many many many many words in it.\n",
				),
			).toBe(14);
		});

		it("stops at the first section heading", () => {
			expect(
				opening(`# Tool\n\nTodo app.\n\n## About\n\n${"word ".repeat(30)}`),
			).toBe(2);
		});

		it("looks at three paragraphs, no more", () => {
			expect(
				opening(`# T\n\nOne.\n\nTwo.\n\nThree.\n\n${"word ".repeat(10)}`),
			).toBe(1);
		});

		it("counts from the top when the README has no title", () => {
			expect(
				opening("Short line.\n\nA second paragraph of seven words here.\n"),
			).toBe(7);
			expect(
				opening("Short line.\n\n## Usage\n\nWords in a section after it.\n"),
			).toBe(2);
		});

		it("takes a top-level heading after a line of text for the title, so the paragraph under it is the opening", () => {
			expect(
				opening(
					"Enough dumping. Let's trap!\n\n# Trap\n\nTrap is a debug server and a set of debug functions for PHP.\n\n## Install\n\nMore words here.\n",
				),
			).toBe(13);
			expect(
				opening(
					'<p align="center">Enough dumping.</p>\n<h1 align="center">Trap</h1>\n\nTrap is a debug server for PHP programs.\n',
				),
			).toBe(8);
		});

		it("is a sentence in an HTML heading of a centred header, which is how such a README says what the project is", () => {
			const header =
				'<p align="center"><a href="https://x.example/chat">Discord</a> <a href="https://x.example/m">Matrix</a></p>\n\n';
			expect(
				opening(
					`${header}<h3 align="center">A cli to browse and watch anime, alone and with friends.</h3>\n\n<h1 align="center">Showcase</h1>\n\n## Install\n\nWords.\n`,
				),
			).toBe(11);
		});

		it("is not a subtitle under a title, which is the tagline and has its own reading", () => {
			const markdown = `<h1 align="center">Tool</h1>\n<h3 align="center">Sorts notes into a weekly digest for you.</h3>\n\n## Why\n\nMore words here.\n`;
			expect(opening(markdown)).toBe(0);
			expect(summariseReadme(markdown).tagline).toBe(
				"Sorts notes into a weekly digest for you.",
			);
		});

		it("is not a short HTML heading, which is a title or a label", () => {
			expect(
				opening(
					`<h1 align="center">Showcase</h1>\n\n## Install\n\nWords here.\n`,
				),
			).toBe(0);
		});

		it("is not a Markdown heading, however long: that is a section", () => {
			expect(
				opening(
					"Short line.\n\n### A long heading with many words in it, really.\n",
				),
			).toBe(2);
		});

		it("is 0 for a README with no prose", () => {
			expect(
				opening("# T\n\n[![b](https://img.shields.io/badge/a-b-c)](x)\n"),
			).toBe(0);
			expect(opening("")).toBe(0);
		});
	});

	it("keeps a short sentence with a link as prose", () => {
		const summary = summariseReadme(
			"Try the [demo](https://demo.example.com) now.",
		);
		expect(summary.firstParagraph).toBe("Try the demo now.");
		expect(summary.proseWords).toBe(4);
	});

	it("handles Windows line endings and a byte-order mark", () => {
		const summary = summariseReadme(
			"﻿# Title\r\n\r\nSome plain words here.\r\n",
		);
		expect(summary.title).toBe("Title");
		expect(summary.proseWords).toBe(4);
	});

	it("does not throw on odd input", () => {
		for (const text of [
			"<<<>>>",
			"```",
			"| a |\n|---|",
			"[]()",
			"![]()",
			"<!-- only a comment -->",
			"\u0000\u0001",
			"#".repeat(10),
		]) {
			expect(() => summariseReadme(text)).not.toThrow();
		}
	});
});
