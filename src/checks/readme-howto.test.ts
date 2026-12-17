import { describe, expect, it } from "vitest";
import { classifyUrl } from "../analyse/classify.ts";
import { starterTemplates } from "../catalogue/templates.ts";
import { localSetupTypes } from "../catalogue/type-groups.ts";
import type { Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import { type ProjectType, projectTypes } from "../model/project-type.ts";
import { readmeHowtoChecks } from "./readme-howto.ts";
import {
	contextOf,
	failed,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "./test-facts.ts";

// Every README, language list and manifest here is hand-made (synthetic).
const typed = (...chosen: ProjectType[]): Facts["types"] => ({
	detected: chosen,
	chosen,
	overridden: true,
	signals: [],
	confidence: "high",
});

function run(id: string, overrides: Partial<Facts>) {
	const check = readmeHowtoChecks[id];
	if (!check) throw new Error(`no check ${id}`);
	return check(
		contextOf({
			repo: read(repoFacts()),
			tree: read(treeOf("README.md", "main.py")),
			...overrides,
		}),
	);
}

const runOn = (id: string, markdown: string, types: ProjectType[] = []) =>
	run(id, { readme: readmeOf(markdown), types: typed(...types) });

const link = "https://o.github.io/r/";
const code = (body: string) => `\`\`\`bash\n${body}\n\`\`\``;

describe("README-SETUP", () => {
	it("an installation section with a code block is met", () => {
		const result = runOn(
			"README-SETUP",
			`# T\n\n## Installation\n\n${code("npm install")}\n`,
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: 'The section "Installation" explains the setup (1 code block).',
		});
	});

	it("a Gleam library that says `gleam add` in a block of its own has said how to set it up", () => {
		const result = runOn(
			"README-SETUP",
			`# tiny_cal\n\nA small calendar library for Gleam.\n\n${code("gleam add tiny_cal@1")}\n\n## Usage\n\nCall \`tiny_cal.today()\`.\n`,
			["library"],
		);
		expect(result.kind).toBe("met");
	});

	it("names the section that is about doing something, not the list of what to have, when neither shows steps", () => {
		const result = runOn(
			"README-SETUP",
			"# T\n\nA small toolbox for plotting.\n\n## Requirements\n\n- MATLAB R2022b\n\n## Installation\n\nOpen the Add-On Explorer and install it.\n",
			["library"],
		);
		expect(result).toMatchObject({
			kind: "notMet",
			summary:
				'The section "Installation" has no commands or numbered steps, so it does not show how to set the project up.',
		});
	});

	it("names the requirements section when it is the only one about setup", () => {
		const result = runOn(
			"README-SETUP",
			"# T\n\nA small toolbox for plotting.\n\n## Requirements\n\n- MATLAB R2022b\n",
			["library"],
		);
		expect(result.summary).toBe(
			'The section "Requirements" has no commands or numbered steps, so it does not show how to set the project up.',
		);
	});

	describe("a set-up section written as a list of bullets", () => {
		it.each(["Getting Started", "Installation", "Setup", "Quick start"])(
			"%s with two bullet steps is met, and says so",
			(heading) => {
				const result = runOn(
					"README-SETUP",
					`# T\n\n## ${heading}\n\n- Create a Discord App to get the bot token.\n- Use the token to invite the bot to your server.\n`,
					["cli"],
				);
				expect(result).toMatchObject({
					kind: "met",
					summary: `The section "${heading}" explains the setup (2 bullet steps).`,
				});
			},
		);

		it("one bullet is not a list of steps", () => {
			expect(
				runOn(
					"README-SETUP",
					"# T\n\n## Installation\n\n- Install it the usual way, and that is all there is to know.\n",
					["cli"],
				).kind,
			).toBe("notMet");
		});

		it.each(["Requirements", "Prerequisites", "Supported platforms"])(
			"bullets under %s are what to have, not steps",
			(heading) => {
				expect(
					runOn(
						"README-SETUP",
						`# T\n\n## ${heading}\n\n- Node 20 or newer\n- A GitHub account\n`,
						["cli"],
					).kind,
				).toBe("notMet");
			},
		);

		it("bullets under a heading that is not about setting up are not steps", () => {
			expect(
				runOn(
					"README-SETUP",
					"# T\n\n## Features\n\n- Fast to start\n- Works offline\n",
					["cli"],
				).kind,
			).toBe("notMet");
		});

		it("numbered steps are still counted as numbered steps", () => {
			expect(
				runOn(
					"README-SETUP",
					"# T\n\n## Setup\n\n1. Download the zip\n2. Unzip it\n",
					["cli"],
				),
			).toMatchObject({ summary: expect.stringContaining("2 numbered steps") });
		});
	});

	describe("a set-up section written as a sentence about files", () => {
		const setup = (body: string, heading = "Installation") =>
			runOn(
				"README-SETUP",
				`# T\n\nA sensor library.\n\n## ${heading}\n\n${body}\n`,
				["library"],
			);

		it.each([
			[
				"fetch it, drop it into a folder, then run an example",
				"To use this library, first fetch the library file, drop it into your libraries folder, then open an example and run it.",
			],
			[
				"download the zip and uncompress it",
				"Download the zip file first, then uncompress it to a folder named Sensor.",
			],
			[
				"unpack the archive and copy a folder",
				"Unpack the archive and copy the Sensor folder into the libraries directory.",
			],
		])("%s is met, and says it is a sentence", (_name, body) => {
			expect(setup(body)).toMatchObject({
				kind: "met",
				summary:
					'The section "Installation" explains the setup (1 install sentence).',
			});
		});

		it("two such sentences are counted", () => {
			expect(
				setup(
					"Download the zip file and unpack it.\n\nClone the extras repository, then copy its folder next to the first one.",
				),
			).toMatchObject({
				summary: expect.stringContaining("2 install sentences"),
			});
		});

		it("a sentence about one kind of action is not the steps", () => {
			expect(
				setup("Download the latest release from the releases page.").kind,
			).toBe("notMet");
		});

		it("a sentence that names a place to click, not what to do with files, is not the steps", () => {
			expect(setup("Open the Add-On Explorer and install it.").kind).toBe(
				"notMet",
			);
		});

		it("a sentence under a heading about what to have is not the steps", () => {
			expect(
				setup(
					"Download and copy the files of the board package first.",
					"Requirements",
				).kind,
			).toBe("notMet");
		});

		it("a sentence under a heading that is not about setting up is not the steps", () => {
			expect(
				setup("Download the data, unpack it and copy a row.", "How it works")
					.kind,
			).toBe("notMet");
		});
	});

	describe("a set-up section that only sends the reader to another page", () => {
		const setup = (body: string, heading = "Quick start") =>
			runOn("README-SETUP", `# T\n\nA tool.\n\n## ${heading}\n\n${body}\n`, [
				"cli",
			]);

		it("a link to a file of the repository is a warning, naming the link", () => {
			const result = setup(
				"To run it, follow the setup instructions in our [documentation](/dev-docs/development.md). There are steps for [Xcode](https://developer.apple.com/xcode/).",
			);
			expect(result).toMatchObject({
				kind: "borderline",
				summary: expect.stringContaining(
					'The section "Quick start" sends the reader to "documentation" for the set-up steps',
				),
				evidence: [
					{
						label: "Link to the steps",
						value: "documentation (/dev-docs/development.md)",
					},
					{ label: "Section", value: "Quick start" },
					{ label: "Holds", value: "15 words" },
				],
			});
		});

		it.each([
			[
				"a docs site worded as documentation",
				"[the setup guide](https://x.example/setup)",
			],
			[
				"a file on GitHub, whatever its text",
				"[here](https://github.com/o/r/blob/main/docs/setup.md)",
			],
			[
				"a folder on GitHub",
				"[here](https://github.com/o/r/tree/main/dev-docs)",
			],
			["the wiki", "[here](https://github.com/o/r/wiki/Setup)"],
			["a relative file written without a slash", "[steps](docs/setup.md)"],
		])("%s is a warning, not a failure", (_name, markdown) => {
			expect(setup(`See ${markdown} for how to set it up.`).kind).toBe(
				"borderline",
			);
		});

		it("a link in a subsection of the set-up section counts", () => {
			const result = runOn(
				"README-SETUP",
				"# T\n\n## Installation\n\n### On a Mac\n\nSee [the guide](docs/mac.md).\n",
				["cli"],
			);
			expect(result.kind).toBe("borderline");
		});

		it("a link in an HTML heading's section counts", () => {
			const result = runOn(
				"README-SETUP",
				'# T\n\n<h2>Installation</h2>\n\n<a href="docs/install.md">Read this</a> to set it up.\n',
				["cli"],
			);
			expect(result.kind).toBe("borderline");
		});

		it("commands in the section beat the link: it is met", () => {
			const result = setup(
				`More in the [documentation](docs/setup.md).\n\n${code("npm install")}`,
			);
			expect(result.kind).toBe("met");
		});

		it.each([
			["a link to a tool", "Install [Node.js](https://nodejs.org) first."],
			["a picture", "It looks like [this picture](docs/setup.png)."],
			["a place in the same README", "See [usage](#usage) below."],
			["an email address", "Ask [us](mailto:team@example.org)."],
		])(
			"%s is not a pointer: still a failure for a tool that needs set-up",
			(_name, body) => {
				expect(setup(body).kind).toBe("notMet");
			},
		);

		it("a link under another heading does not count for this one", () => {
			const result = runOn(
				"README-SETUP",
				"# T\n\n## Setup\n\nTodo.\n\n## Contributing\n\nThe [documentation](docs/dev.md) has more.\n",
				["cli"],
			);
			expect(result.kind).toBe("notMet");
		});

		it("is a warning for a project that needs no local setup too, with the same reading", () => {
			const result = runOn(
				"README-SETUP",
				"# T\n\n## Installation\n\nSee the [guide](docs/install.md).\n",
				["browser-extension"],
			);
			expect(result).toMatchObject({
				kind: "borderline",
				summary: expect.stringContaining("sends the reader to"),
			});
		});

		it("an address with no words is named by itself", () => {
			const result = setup("[![steps](docs/steps.svg)](docs/setup.md)");
			expect(result).toMatchObject({
				kind: "borderline",
				evidence: expect.arrayContaining([
					expect.objectContaining({
						label: "Link to the steps",
						value: "docs/setup.md",
					}),
				]),
			});
		});
	});

	it("a getting started section with numbered steps is met", () => {
		const result = runOn(
			"README-SETUP",
			"# T\n\n## Getting started\n\n1. Download the zip\n2. Unzip it\n3. Open index.html\n",
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("3 numbered steps"),
		});
	});

	it("one numbered item is not a list of steps", () => {
		const result = runOn(
			"README-SETUP",
			"# T\n\n## Setup\n\n1. Open it, and that is all there is to know about this.\n",
		);
		expect(result.kind).toBe("borderline");
	});

	it("set-up commands anywhere in a code block are met, with no setup heading", () => {
		const result = runOn(
			"README-SETUP",
			`# T\n\n## Usage\n\n${code("pip install -r requirements.txt\npython app.py")}\n`,
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("no section is named for setup"),
			evidence: [
				{ label: "Set-up commands", value: "pip install -r requirements.txt" },
			],
		});
	});

	it("a Docker Compose project's one command builds and starts it, so it is the set-up", () => {
		const result = runOn(
			"README-SETUP",
			`# T\n\n## Run with Docker\n\n${code("docker compose up -d --build")}\n`,
			["web-app"],
		);
		expect(result).toMatchObject({
			kind: "met",
			evidence: [
				{ label: "Set-up commands", value: "docker compose up -d --build" },
			],
		});
	});

	it("a project opened by a link is met when the README links to the Playable URL", () => {
		const result = runOn("README-SETUP", `# T\n\nPlay it at ${link}\n`, [
			"web-app",
		]);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("opening a link"),
		});
	});

	it.each([
		"web-app",
		"game-web",
		"game-roblox",
		"browser-extension",
		"mobile-app",
		"bot",
	] as const)("%s is opened by a link", (type) => {
		const result = runOn("README-SETUP", `# T\n\n[Try it](${link})\n`, [type]);
		expect(result.kind).toBe("met");
	});

	describe("a mod or plugin installed from its listing page", () => {
		const listing = "https://modrinth.com/mod/rainbow-wood";
		const modOn = (
			id: string,
			markdown: string,
			playableUrl = listing,
			types: ProjectType[] = ["mod-plugin"],
		) =>
			run(id, {
				readme: readmeOf(markdown),
				types: typed(...types),
				submission: { codeUrl: "https://github.com/o/r", playableUrl },
				playableLink: classifyUrl(playableUrl),
			});
		const badge = `# Wood\n\n[![modrinth](https://example.com/b.svg)](${listing})\n\nAdds new wood.\n`;

		it.each(["README-SETUP", "README-RUN"])(
			"%s is met when the README links to the listing",
			(id) => {
				expect(modOn(id, badge)).toMatchObject({
					kind: "met",
					summary:
						"This project is installed from its listing page, and the README links to it.",
				});
			},
		);

		it.each(["README-SETUP", "README-RUN"])(
			"%s still fails when the README does not link to the listing",
			(id) => {
				expect(modOn(id, "# Wood\n\nAdds new wood.\n").kind).toBe("notMet");
			},
		);

		it("a release link is not a listing, so the README has to say how to install it", () => {
			const release = "https://github.com/o/r/releases/tag/v1";
			const result = modOn(
				"README-SETUP",
				`# Wood\n\nGet it at ${release}\n`,
				release,
			);
			expect(result.kind).toBe("notMet");
		});

		it("a mod that is also a command line tool needs its own set-up steps", () => {
			expect(
				modOn("README-SETUP", badge, listing, ["mod-plugin", "cli"]).kind,
			).toBe("notMet");
		});
	});

	describe("commands written in the text, not in a code block", () => {
		const bullets =
			"# T\n\n## Usage\n\n### From the repository\n\n- Install Python\n- Run `python -m pip install -r requirements.txt`\n- Run `python -m tool.main`\n";
		const quotes =
			'# T\n\n## Notes\n\n- Just use "pip install hcai" on your terminal.\n- Then run "hcai".\n\n## Run it locally?\n\n### Dependencies\n\n- pip install -r requirements.txt\n\n### Run it\n\n- Run it via "python -m hcai.main"\n';

		it.each([
			["inline code in bullets", bullets],
			["commands in quotes and a bare command item", quotes],
		])(
			"README-SETUP is met by %s, for a type that needs local setup",
			(_name, markdown) => {
				expect(runOn("README-SETUP", markdown, ["cli"])).toMatchObject({
					kind: "met",
					summary: expect.stringContaining("set-up commands in its text"),
					evidence: [{ label: "Set-up commands in the text" }],
				});
			},
		);

		it.each([
			[
				"inline code in bullets",
				"# T\n\n## Notes\n\n- Install Python\n- Then start it with `python -m tool.main`\n",
				"python -m tool.main",
			],
			[
				"commands in quotes",
				'# T\n\n## Notes\n\n- Start it via "python -m hcai.main"\n',
				"python -m hcai.main",
			],
		])("README-RUN is met by %s", (_name, markdown, command) => {
			expect(runOn("README-RUN", markdown, ["cli"])).toMatchObject({
				kind: "met",
				summary: expect.stringContaining(command),
				evidence: [{ label: "Run commands in the text" }],
			});
		});

		it("a section that already has a code block is judged as before", () => {
			expect(
				runOn("README-SETUP", `# T\n\n## Install\n\n${code("npm install")}\n`, [
					"cli",
				]),
			).toMatchObject({
				kind: "met",
				summary: 'The section "Install" explains the setup (1 code block).',
			});
		});

		it("a chat command or a flag in the text is not a run command", () => {
			expect(
				runOn(
					"README-RUN",
					"# T\n\nUse `/help` in chat, or pass `--verbose` for more.\n",
					["cli"],
				).kind,
			).toBe("notMet");
		});

		it.each(["README-SETUP", "README-RUN"])(
			"%s: the commands in the text of a starter's unchanged README are the starter's, not the project's",
			(id) => {
				const cra =
					starterTemplates
						.find((template) => template.id === "create-react-app")
						?.versions[0]?.lines.join("\n") ?? "";
				expect(cra).toContain("npm start");
				expect(runOn(id, cra, ["cli"])).toMatchObject({
					kind: "notMet",
					summary: expect.stringContaining("came with Create React App"),
				});
			},
		);
	});

	describe("a game that is a web game and a game for download", () => {
		const both: ProjectType[] = ["game-download", "game-web"];

		it.each(["README-SETUP", "README-RUN"])(
			"%s is met by a link to the page where it is played: the download is another way to play the same game",
			(id) => {
				expect(runOn(id, `# T\n\n[Play](${link})\n`, both)).toMatchObject({
					kind: "met",
					summary: expect.stringContaining("opening a link"),
				});
			},
		);

		it.each(["README-SETUP", "README-RUN"])(
			"%s is a warning, not a failure, when the README does not link to it",
			(id) => {
				expect(runOn(id, "# T\n\nA small fishing game.\n", both).kind).toBe(
					"borderline",
				);
			},
		);

		describe("a game for download alone", () => {
			const game = (id: string, markdown: string) =>
				runOn(id, markdown, ["game-download"]);

			it.each(["README-SETUP", "README-RUN"])(
				"%s is a warning, not a failure, when the README says nothing: the guidelines accept the instructions on the page where the game is hosted",
				(id) => {
					expect(game(id, `# T\n\n[Play](${link})\n`)).toMatchObject({
						kind: "borderline",
						summary: expect.stringContaining(
							"the guidelines also accept this on the page where the game is hosted (itch.io, say)",
						),
					});
				},
			);

			it("a project of another kind that is also a game for download keeps the note off its warning", () => {
				const result = runOn("README-SETUP", "# T\n\nA small thing.\n", [
					"web-app",
				]);
				expect(result.kind).toBe("borderline");
				expect(result.summary).not.toContain("itch.io");
			});

			it("a game that is also a command line tool still fails, for the tool", () => {
				expect(
					runOn("README-SETUP", "# T\n\nA game.\n", ["game-download", "cli"])
						.kind,
				).toBe("notMet");
			});
		});

		describe("a game or an app for download that explains itself under Download and Controls", () => {
			const download = (
				body: string,
				types: ProjectType[] = ["game-download"],
			) =>
				runOn(
					"README-SETUP",
					`# T\n\nA small arcade game.\n\n${body}\n`,
					types,
				);

			it.each(["Download", "Downloads", "Download and install"])(
				"a %s section with numbered steps is the set-up",
				(heading) => {
					expect(
						download(
							`## ${heading}\n\n1. Download the zip from the Releases page.\n2. Extract it.\n3. Double-click T.exe.`,
						),
					).toMatchObject({
						kind: "met",
						summary: expect.stringContaining(
							`explains the setup (3 numbered steps)`,
						),
					});
				},
			);

			it("a Download section with a command is the set-up", () => {
				expect(
					download(
						`## Download\n\n${code("wget https://x.example/t.tar.gz")}`,
						["desktop-app"],
					).kind,
				).toBe("met");
			});

			it("a Download section with only a sentence is still not set-up steps, for an app", () => {
				expect(
					download("## Download\n\nGet it from the Releases page.", [
						"desktop-app",
					]).kind,
				).toBe("notMet");
			});

			it("a Controls section is how the game is used", () => {
				expect(
					runOn(
						"README-RUN",
						"# T\n\nA small arcade game.\n\n## Controls\n\nArrow keys move, space jumps.\n",
						["game-download"],
					),
				).toMatchObject({
					kind: "met",
					summary: 'The section "Controls" explains how to use the project.',
				});
			});
		});

		it("a game that is also a command line tool needs set-up steps for that part", () => {
			expect(
				runOn("README-SETUP", `# T\n\n[Play](${link})\n`, [...both, "cli"])
					.kind,
			).toBe("notMet");
		});
	});

	it("a web app whose README does not link to the Playable URL is a warning", () => {
		const result = runOn(
			"README-SETUP",
			"# T\n\nA small web app for lists.\n",
			["web-app"],
		);
		expect(result.kind).toBe("borderline");
	});

	it("a web app that is also a library is not opened by a link", () => {
		const result = runOn("README-SETUP", `# T\n\nTry it at ${link}\n`, [
			"web-app",
			"library",
		]);
		expect(result.kind).toBe("notMet");
	});

	it.each(localSetupTypes)("%s with no setup steps is not met", (type) => {
		const result = runOn("README-SETUP", "# T\n\nA small thing for you.\n", [
			type,
		]);
		expect(result.kind).toBe("notMet");
	});

	it.each(
		projectTypes.filter(
			(type) => !(localSetupTypes as readonly ProjectType[]).includes(type),
		),
	)("%s with no setup steps is a warning, not a failure", (type) => {
		const result = runOn("README-SETUP", "# T\n\nA small thing for you.\n", [
			type,
		]);
		expect(result.kind).toBe("borderline");
	});

	it("an unknown type with no setup steps is a warning", () => {
		const result = runOn("README-SETUP", "# T\n\nA small thing for you.\n");
		expect(result.kind).toBe("borderline");
	});

	it("a setup heading with only prose says it has no commands or steps", () => {
		const result = runOn(
			"README-SETUP",
			"# T\n\n## Installation\n\nJust download it and double-click the file.\n",
			["cli"],
		);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining('"Installation" has no commands'),
		});
	});

	it("a heading about tests is not a setup section", () => {
		const result = runOn(
			"README-SETUP",
			`# T\n\n## Running the tests\n\n${code("echo hi")}\n`,
			["cli"],
		);
		expect(result.kind).toBe("notMet");
	});

	it("lists the headings the README does have as evidence", () => {
		const result = runOn("README-SETUP", "# T\n\n## About\n\n## Credits\n", [
			"cli",
		]);
		expect(result).toMatchObject({
			evidence: [
				{ label: "Headings in the README", value: "T; About; Credits" },
			],
		});
	});

	it("cuts a long list of headings", () => {
		const headings = Array.from({ length: 15 }, (_, i) => `## Part ${i}`).join(
			"\n\n",
		);
		const result = runOn("README-SETUP", `# T\n\n${headings}\n`, ["cli"]);
		expect(result).toMatchObject({
			evidence: [{ value: expect.stringContaining("and 4 more") }],
		});
	});

	it("says there are no headings when there are none", () => {
		const result = runOn("README-SETUP", "Just words here.", ["cli"]);
		expect(result).toMatchObject({ evidence: [{ value: "none" }] });
	});
});

describe("README-RUN", () => {
	it("a command that starts the project is met", () => {
		const result = runOn(
			"README-RUN",
			`# T\n\n${code("npm install\nnpm start")}\n`,
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: "The README shows how to start the project (npm start).",
			evidence: [{ label: "Run commands", value: "npm start" }],
		});
	});

	describe("a section headed Use or Using", () => {
		it("explains how to use the project, with no command in it", () => {
			for (const heading of ["Use", "Using the app"]) {
				expect(
					runOn(
						"README-RUN",
						`# T\n\nA bridge.\n\n## ${heading}\n\nOpen **Bridge** in the sidebar.\n\n- **Scan** finds devices.\n`,
						["self-hosted"],
					),
					heading,
				).toMatchObject({
					kind: "met",
					summary: `The section "${heading}" explains how to use the project.`,
				});
			}
		});

		it("is not made by a heading that only holds the word: use cases, terms of use", () => {
			for (const heading of ["Use cases", "Terms of Use", "Fair use"]) {
				expect(
					runOn(
						"README-RUN",
						`# T\n\nA bridge.\n\n## ${heading}\n\nSome words about it, in a few sentences.\n`,
						["self-hosted"],
					),
					heading,
				).toMatchObject({ kind: "notMet" });
			}
		});
	});

	describe("a tool shown by its own name", () => {
		const session =
			"$ ctf-party 'security' to_hex\n7365\n\n$ ctf-party 'NzQ=' from_b64\n";
		const named = (markdown: string, name = "ctf-party") =>
			run("README-RUN", {
				readme: readmeOf(markdown),
				types: typed("cli"),
				repo: read(repoFacts({ name })),
			});

		it("is met by a command that starts with the repository's name, flags or not", () => {
			const result = named(`# ctf-party\n\n${code(session)}\n`);
			expect(result).toMatchObject({
				kind: "met",
				summary: expect.stringContaining(
					"run by its own name (ctf-party 'security' to_hex)",
				),
				evidence: [
					{
						label: "Commands named after the project",
						value: "ctf-party 'security' to_hex\nctf-party 'NzQ=' from_b64",
					},
				],
			});
		});

		it("takes the README's title when the repository has another name, and ignores case, dashes and a path", () => {
			expect(
				named(`# Ctf_Party\n\n${code("./ctf-party init")}\n`, "some-repo").kind,
			).toBe("met");
			expect(
				named(`# Tuido - a todo list\n\n${code("tuido add milk")}\n`, "x").kind,
			).toBe("met");
		});

		it("is not met by another program's command, or by a name too short to prove anything", () => {
			expect(named(`# ctf-party\n\n${code("pytest tests")}\n`).kind).toBe(
				"notMet",
			);
			expect(named(`# ab\n\n${code("ab run")}\n`, "ab").kind).toBe("notMet");
		});

		it("is met by the project's own program given run, start or serve, whatever the repository is called", () => {
			const result = named(
				`# Housing alerts\n\n${code('pip install ".[gui]"\nxiorbot init\nxiorbot run   # or: xiorbot gui')}\n`,
				"xior-housing-bot",
			);
			expect(result).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("xiorbot run"),
			});
		});

		it("is met by docker compose given options before up", () => {
			expect(
				named(
					`# Bot\n\n${code("docker compose -f docker/dev.yml --profile local up -d --build")}\n`,
					"discord-bot",
				).kind,
			).toBe("met");
		});

		it("is not met by the run of a tool that checks any project's code", () => {
			expect(
				named(
					`# Bot\n\n${code("pre-commit install\npre-commit run --all-files")}\n`,
					"discord-bot",
				).kind,
			).toBe("notMet");
		});

		it("is not met by the name in prose", () => {
			expect(
				named("# ctf-party\n\nUse ctf-party to turn text into hex.\n").kind,
			).toBe("notMet");
		});
	});

	describe("a section about the command line", () => {
		it("is a usage section: its words explain how to use a tool", () => {
			const result = runOn(
				"README-RUN",
				"# T\n\nA small archiver.\n\n## On the command line\n\nIt has familiar commands: `a`, `x` and `l`. Full reference: [docs/CLI.md](docs/CLI.md).\n",
				["cli"],
			);
			expect(result).toMatchObject({
				kind: "met",
				summary:
					'The section "On the command line" explains how to use the project.',
			});
		});

		it("is found whatever its punctuation", () => {
			for (const heading of [
				"Command-line usage",
				"Command Line",
				"The command line",
			]) {
				expect(
					runOn(
						"README-RUN",
						`# T\n\nA tool.\n\n## ${heading}\n\nRun it with a file name.\n`,
						["cli"],
					).kind,
					heading,
				).toBe("met");
			}
		});

		it("is not made by a title that holds the letters cli", () => {
			expect(
				runOn("README-RUN", "# my-cli\n\nA small tool that does a thing.\n", [
					"cli",
				]).kind,
			).toBe("notMet");
		});
	});

	describe("a usage or documentation section that only sends the reader to the usage", () => {
		const usage = (markdown: string, types: ProjectType[] = ["cli"]) =>
			runOn("README-RUN", `# T\n\nA tool.\n\n${markdown}\n`, types);

		it("a documentation section that links a file of the repository is a warning, naming the link", () => {
			const result = usage(
				"## Documentation\n\nSee [the reference](docs/CLI.md).",
			);
			expect(result).toMatchObject({
				kind: "borderline",
				summary:
					'The section "Documentation" sends the reader to "the reference" for how to use the project and shows no command that starts it. Add the main commands here too, so a reviewer does not have to leave the README to see how the project is used.',
				evidence: [
					{ label: "Link to the usage", value: "the reference (docs/CLI.md)" },
					{ label: "Section", value: "Documentation" },
					{ label: "Holds", value: "0 words" },
				],
			});
		});

		it("a documentation section that links a site, whatever its words, is a warning", () => {
			const result = usage(
				"## Documentation\n\nDocumentation and examples available at [py.contrails.org](https://py.contrails.org).",
				["library"],
			);
			expect(result).toMatchObject({
				kind: "borderline",
				evidence: [
					{
						label: "Link to the usage",
						value: "py.contrails.org (https://py.contrails.org)",
					},
					{},
					{},
				],
			});
		});

		it("a usage section that is only a link is a warning", () => {
			const result = usage("## Usage\n\n[Read the docs](docs/usage.md)");
			expect(result).toMatchObject({
				kind: "borderline",
				summary: expect.stringContaining(
					'The section "Usage" sends the reader to "Read the docs" for how to use the project',
				),
			});
		});

		it.each([
			[
				"Quickstart",
				"Detailed instructions can be found at https://docs.example.org/cli-quickstart.",
			],
			["Getting started", "Read [the docs](https://docs.example.org/start)."],
		])(
			"a %s section that only gives where the instructions are is a warning",
			(heading, body) => {
				expect(usage(`## ${heading}\n\n${body}`).kind).toBe("borderline");
			},
		);

		it.each([
			["a docs heading", "## Docs"],
			["a guide heading", "## User guide"],
			["a wiki heading", "## Wiki"],
			["a usage heading", "## How to use"],
		])("%s with a link to a page is a warning", (_name, heading) => {
			expect(
				usage(`${heading}\n\n[Full details](https://x.example/details)`).kind,
			).toBe("borderline");
		});

		it("is a warning for a project that needs no local run too, with the same reading", () => {
			expect(
				usage("## Documentation\n\nSee [the docs](docs/index.md).", [
					"browser-extension",
				]).kind,
			).toBe("borderline");
		});

		it("a link in a subsection of the section counts", () => {
			expect(
				usage(
					"## Documentation\n\n### Commands\n\nSee [the list](docs/commands.md).",
				).kind,
			).toBe("borderline");
		});

		it("a command in the README beats the link: it is met", () => {
			expect(
				usage(
					`## Documentation\n\nSee [the docs](docs/index.md).\n\n${code("mytool --help")}`,
				).kind,
			).toBe("met");
		});

		it("a getting started section names the documentation link, not a download beside it", () => {
			const result = usage(
				"## Getting Started\n\nDownload it from the [releases page](https://example.org/releases) and read the [documentation](https://example.org/docs).",
			);
			expect(result).toMatchObject({
				kind: "borderline",
				evidence: [
					{
						label: "Link to the usage",
						value: "documentation (https://example.org/docs)",
					},
					{},
					{},
				],
			});
		});

		it("a getting started section with only a download link is still a failure for a tool", () => {
			expect(
				usage(
					"## Getting Started\n\nDownload it from the [releases page](https://example.org/releases).",
				).kind,
			).toBe("notMet");
		});

		it.each([
			["a badge", "[![docs](https://img.example/docs.svg)](https://x.example)"],
			["a place in the same README", "See [the usage](#usage) below."],
			["an email address", "Ask [us](mailto:team@example.org)."],
			["the license", "See the [license](LICENSE)."],
			["a picture of the repository", "See [this](docs/screenshot.png)."],
		])("%s is not a pointer: still a failure for a tool", (_name, body) => {
			expect(usage(`## Documentation\n\n${body}`).kind).toBe("notMet");
		});

		it("a link under another heading does not count for this one", () => {
			expect(
				usage(
					"## Documentation\n\nComing soon.\n\n## Contributing\n\nThe [guide](docs/dev.md) has more.",
				).kind,
			).toBe("notMet");
		});

		it("a section with no link at all is still a failure for a tool", () => {
			expect(usage("## Documentation\n\nComing soon.").kind).toBe("notMet");
		});
	});

	describe("a library shown by its code", () => {
		const library = (markdown: string) =>
			runOn("README-RUN", markdown, ["library"]);

		it("is met by code examples in a programming language, in any section", () => {
			const result = library(
				"# T\n\n## Restful APIs\n\n```ruby\nclient = Tool.new\nclient.fetch\n```\n\n```js\ntool.fetch()\n```\n",
			);
			expect(result).toMatchObject({
				kind: "met",
				summary:
					"The README shows the library in use: 2 code examples (ruby, js).",
				evidence: [{ label: "Code examples", value: "2 blocks in ruby, js" }],
			});
		});

		it.each(["json", "yaml", "toml", "diff", "dockerfile", "bash", "env"])(
			"is not met by a %s block, which is data or a command",
			(lang) => {
				expect(
					library(`# T\n\nA library.\n\n\`\`\`${lang}\nx: 1\n\`\`\`\n`).kind,
				).toBe("notMet");
			},
		);

		it("is not met by a block with no language, which may be anything", () => {
			expect(library("# T\n\n```\nTool.new\n```\n").kind).toBe("notMet");
		});

		it("is judged only for a library: a tool with code in its README still needs a way to run it", () => {
			expect(
				runOn("README-RUN", "# T\n\n```ruby\nTool.new\n```\n", ["cli"]).kind,
			).toBe("notMet");
		});

		it("an Examples section with words or code is the usage section", () => {
			expect(
				library("# T\n\n## Examples\n\nCall it like this and it works.\n").kind,
			).toBe("met");
			expect(library("# T\n\n## Synopsis\n\n```\nTool.new\n```\n").kind).toBe(
				"met",
			);
		});
	});

	it("a usage section with words is met", () => {
		const result = runOn(
			"README-RUN",
			"# T\n\n## Usage\n\nOpen the page and press the big green button to begin.\n",
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: 'The section "Usage" explains how to use the project.',
		});
	});

	it("a usage heading with nothing under it does not count", () => {
		const result = runOn("README-RUN", "# T\n\n## Usage\n\n## License\n", [
			"cli",
		]);
		expect(result.kind).toBe("notMet");
	});

	it("a project opened by a link is met when the README links to the Playable URL", () => {
		const result = runOn("README-RUN", `# T\n\nLive: ${link}\n`, ["web-app"]);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("opening a link"),
		});
	});

	it("a project's own lint script is not how to start it: the install-and-use section is what shows that", () => {
		const result = runOn(
			"README-RUN",
			"# T\n\n## Install and use\n\n1. Open chrome://extensions and load the folder.\n2. Open the page and press the button.\n\n## Development\n\n```bash\nnpm ci\nnpm run check\n```\n",
			["browser-extension"],
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: 'The section "Install and use" explains how to use the project.',
		});
	});

	it("a heading about tests is not a usage section", () => {
		const result = runOn(
			"README-RUN",
			"# T\n\n## Running the tests\n\nRun the checks before you push.\n",
			["cli"],
		);
		expect(result.kind).toBe("notMet");
	});

	it.each(localSetupTypes)(
		"%s with nothing about running it is not met",
		(type) => {
			const result = runOn("README-RUN", "# T\n\nA small thing for you.\n", [
				type,
			]);
			expect(result.kind).toBe("notMet");
		},
	);

	it("a web app with nothing about running it is a warning", () => {
		const result = runOn("README-RUN", "# T\n\nA small thing for you.\n", [
			"web-app",
		]);
		expect(result.kind).toBe("borderline");
	});

	it("an unknown type with nothing about running it is a warning", () => {
		const result = runOn("README-RUN", "# T\n\nA small thing for you.\n");
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("no usage section"),
		});
	});
});

describe("README-RUN: set-up steps that end in starting the project", () => {
	const addOn = (steps: string, heading = "Installation") =>
		`# Acme Sync\n\nAn add-on that syncs the lights.\n\n## ${heading}\n\n${steps}\n`;
	const numbered =
		"1. Add `https://github.com/o/acme` as a repository in the add-on store.\n2. Install **Acme Sync** and start it.\n";

	it.each(["self-hosted", "docker-image", "cli", "desktop-app"] as const)(
		"%s: a numbered install step that says to start it is met, and quotes the step",
		(type) => {
			expect(runOn("README-RUN", addOn(numbered), [type])).toMatchObject({
				kind: "met",
				summary:
					'The set-up steps in "Installation" include starting the project ("Install Acme Sync and start it.").',
				evidence: [
					{
						label: "Step that starts the project",
						value: "Install Acme Sync and start it.",
					},
					{ label: "Section", value: "Installation" },
				],
			});
		},
	);

	it("a bullet step with a button to press is met", () => {
		const result = runOn(
			"README-RUN",
			addOn(
				"- Open the store.\n- Install Acme Sync, then select **Start** and open the Web UI.\n",
			),
			["self-hosted"],
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("select Start and open the Web UI"),
		});
	});

	it("a step under a heading that is not about setup does not count", () => {
		const result = runOn(
			"README-RUN",
			addOn("1. Clone the repository.\n2. Start the app.\n", "Development"),
			["self-hosted"],
		);
		expect(result.kind).toBe("notMet");
	});

	it("install steps that never start anything are still not how to run it", () => {
		const result = runOn(
			"README-RUN",
			addOn(
				"1. Add `https://github.com/o/acme` as a repository.\n2. Install **Acme Sync**.\n",
			),
			["self-hosted"],
		);
		expect(result.kind).toBe("notMet");
	});

	it("the Start menu and a step that starts by something else are not starting the project", () => {
		const result = runOn(
			"README-RUN",
			addOn(
				"1. Open the Start menu and search for Terminal.\n2. Start by installing Node.js.\n",
			),
			["cli"],
		);
		expect(result.kind).toBe("notMet");
	});

	it("a start step in a paragraph, not in a list, is not read as a step", () => {
		const result = runOn(
			"README-RUN",
			addOn("Install the add-on, then start the app from its page.\n"),
			["self-hosted"],
		);
		expect(result.kind).toBe("notMet");
	});
});

describe("README-RUN: an integration or a card for HACS is used by configuring it", () => {
	// Of 35 READMEs of repositories for HACS, 12 had no usage section by the usual words and 6 of them had
	// a section called Configuration, Set up or Options, which is how an integration is switched on.
	const hacsTree = read(
		treeOf("README.md", "hacs.json", "custom_components/heater/manifest.json"),
	);
	const body =
		"Add the integration under Devices and services, then pick the model.\n";
	const heater = (heading: string, text = body) =>
		`# Heater\n\nAn integration for a heat pump.\n\n## Installation\n\n1. Add it in HACS.\n2. Restart.\n\n## ${heading}\n\n${text}`;
	const runHeater = (markdown: string, tree = hacsTree) =>
		run("README-RUN", {
			readme: readmeOf(markdown),
			tree,
			types: typed("self-hosted"),
		});

	it.each([
		"Configuration",
		"Configure",
		"Set up",
		"Setup",
		"Options",
		"⚙️ Configuration",
	])("a section headed %s is the usage", (heading) => {
		expect(runHeater(heater(heading))).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("how to set the integration up"),
			evidence: [{ label: "Section", value: heading }, {}],
		});
	});

	it("is not met by an empty section", () => {
		expect(runHeater(heater("Configuration", "")).kind).toBe("notMet");
	});

	it.each(["Configurations of the author's house", "Reconfiguration notes"])(
		"is not met by a heading that only contains the word: %s",
		(heading) => {
			expect(runHeater(heater(heading)).kind).toBe("notMet");
		},
	);

	it("counts for a repository with an integration folder and no hacs.json", () => {
		const tree = read(
			treeOf("README.md", "custom_components/heater/manifest.json"),
		);
		expect(runHeater(heater("Configuration"), tree).kind).toBe("met");
	});

	it("does not count for a project that is not a repository for HACS", () => {
		const tree = read(treeOf("README.md", "server.py", "Dockerfile"));
		expect(runHeater(heater("Configuration"), tree).kind).toBe("notMet");
	});
});

describe("README-TECH", () => {
	const languages = read({ Python: 5000, HTML: 800 });
	const files = read({
		"requirements.txt": {
			ok: true as const,
			text: "flask\nrich\n",
			truncated: false,
		},
	});

	it("a built with section is met", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\n## Built with\n\n- Flask\n- SQLite\n"),
			languages,
			files,
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: 'The section "Built with" names the technology.',
		});
	});

	it("two names from the languages and packages are met", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\nA site written in Python with Flask.\n"),
			languages,
			files,
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: "The README names the technology: Python, flask.",
		});
	});

	it("one name loose in the text is not enough when the project has several", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\nPython scripts for a site about lists.\n"),
			languages,
			files,
		});
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("fewer than two"),
			evidence: [{ value: "Python" }],
		});
	});

	it("one tool a sentence says it is made with is enough", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\nA site written in Python.\n"),
			languages,
			files,
		});
		expect(result).toMatchObject({
			kind: "met",
			summary:
				'The README says what the project is made with: "written in Python".',
		});
	});

	it("a framework the repository does not list is enough in a sentence", () => {
		const result = run("README-TECH", {
			readme: readmeOf(
				"# T\n\nThis website is made using the Django framework.\n",
			),
			languages: read({ HTML: 900, CSS: 300 }),
			files: failed({ reason: "timeout" }),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("made using the Django framework"),
		});
	});

	it("a footer that says it is built in two tools the repository does not show is enough", () => {
		// A project whose code is kept elsewhere: the repository's own files are only a page and a script.
		const result = run("README-TECH", {
			readme: readmeOf(
				'# T\n\nAn app for lists.\n\n<sub><b>T</b> · made by <a href="https://example.com/sam">Sam</a> · built in Rust and TypeScript · runs on your own machine</sub>\n',
			),
			languages: read({ HTML: 900, PowerShell: 300 }),
			files: failed({ reason: "timeout" }),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining('"built in Rust and TypeScript'),
		});
	});

	it("built in public is a way of working, not a tool", () => {
		const result = run("README-TECH", {
			readme: readmeOf(
				"# T\n\nAn app for lists.\n\n## Built in Public\n\nOne commit a day, built in public.\n",
			),
			languages: read({ HTML: 900, PowerShell: 300 }),
			files: failed({ reason: "timeout" }),
		});
		expect(result).toMatchObject({ kind: "notMet" });
	});

	it("a project with one language to name has named it once it says it", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\nA Zig program that sorts lists.\n"),
			languages: read({ Zig: 5000, Shell: 20, C: 30 }),
			files: failed({ reason: "timeout" }),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: "The README names the technology: Zig.",
		});
	});

	it("a project with one language still fails a README that never names it", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\nA program that sorts lists.\n"),
			languages: read({ Zig: 5000, Shell: 20, C: 30 }),
			files: failed({ reason: "timeout" }),
		});
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("it never names Zig"),
			evidence: [{ value: "none" }],
		});
	});

	describe("a C# project whose README says .NET, not C#", () => {
		const csharp = (markdown: string) =>
			run("README-TECH", {
				readme: readmeOf(markdown),
				languages: read({ "C#": 5000 }),
				files: failed({ reason: "timeout" }),
			});

		it.each([
			[
				"a dotnet command",
				"A small library.\n\n```bash\ndotnet add package Acme.Thing\n```\n",
			],
			["the words .NET 8", "A small library for .NET 8 and later.\n"],
			[
				"a block fenced as csharp",
				"A small library.\n\n```csharp\nvar x = 1;\n```\n",
			],
			["a block fenced as cs", "A small library.\n\n```cs\nvar x = 1;\n```\n"],
		])("%s names the language", (_, body) => {
			expect(csharp(`# T\n\n${body}`)).toMatchObject({
				kind: "met",
				summary: "The README names the technology: C#.",
			});
		});

		it("a README with none of these still never names it", () => {
			expect(csharp("# T\n\nA small library for lists.\n")).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("it never names C#"),
			});
		});

		it("a block fenced as csharp does not name another language", () => {
			const result = run("README-TECH", {
				readme: readmeOf("# T\n\nA site.\n\n```csharp\nvar x = 1;\n```\n"),
				languages: read({ Python: 5000 }),
				files: failed({ reason: "timeout" }),
			});
			expect(result.kind).toBe("notMet");
		});
	});

	describe("a project whose README names its engine or framework, not the language", () => {
		const made = (language: string, markdown: string) =>
			run("README-TECH", {
				readme: readmeOf(`# T\n\n${markdown}`),
				languages: read({ [language]: 5000 }),
				files: failed({ reason: "timeout" }),
			});

		it.each([
			["GDScript", "A plugin for Godot 4 that adds water shaders.\n"],
			["C#", "A Unity package that adds a health component.\n"],
			["Kotlin", "Open the project and run it with Gradle.\n"],
			["Kotlin", "Built on Jetpack Compose.\n"],
			["Swift", "A SwiftUI app for tracking plants.\n"],
			["Swift", "Open the project in Xcode and press run.\n"],
			["PHP", "A Laravel package that backs up your site.\n"],
			["PHP", "Install it with Composer.\n"],
			["Common Lisp", "It targets SBCL and has no runtime dependencies.\n"],
			["Common Lisp", "Load the system with Quicklisp.\n"],
			["Common Lisp", "A system defined with ASDF.\n"],
			["Common Lisp", "Sources are written as Lisp data.\n"],
			["Common Lisp", "Try it:\n\n```lisp\n(print 1)\n```\n"],
			["Dart", "A Flutter app for tracking plants.\n"],
			["Svelte", "A SvelteKit app for tracking plants.\n"],
			["Svelte", "Deploy as a Node/SvelteKit service.\n"],
			["Solidity", "A Foundry project with one contract.\n"],
			["Solidity", "Tested with Hardhat.\n"],
			["Solidity", "Built on OpenZeppelin's audited contracts.\n"],
			["Solidity", "Run `forge test` to check it.\n"],
			["Solidity", "A vault.\n\n```solidity\ncontract Vault {}\n```\n"],
			[
				"HCL",
				"The infrastructure of a home cluster, managed with Terraform.\n",
			],
			["HCL", "Applied with OpenTofu.\n"],
			["HCL", 'A module:\n\n```hcl\nmodule "net" {}\n```\n'],
			["HCL", 'A module:\n\n```tf\nmodule "net" {}\n```\n'],
			["TSQL", "Run the scripts against SQL Server 2022.\n"],
			["TSQL", "Open the scripts in SSMS and press execute.\n"],
			["TSQL", "Written in T-SQL.\n"],
			["PLpgSQL", "A schema for PostgreSQL 16.\n"],
			["PLpgSQL", "The tables live in Supabase.\n"],
			["PLpgSQL", "Load it with `psql -f schema.sql`.\n"],
			["Lua", "A LÖVE game about a duck.\n"],
			["Lua", "Run it with Love2D.\n"],
			["mcfunction", "A Minecraft data pack that adds new recipes.\n"],
			["mcfunction", "Put the datapack in your world's datapacks folder.\n"],
			["Luau", "A Roblox game about a duck.\n"],
			["Luau", "Build the place with Rojo.\n"],
			["Verilog", "Synthesised with Vivado for a small board.\n"],
			["Verilog", "Simulate it with Verilator.\n"],
			["SystemVerilog", "Run the testbench with Icarus Verilog.\n"],
			["SystemVerilog", "A UVM environment for a bus.\n"],
			["VHDL", "Open the project in Quartus and compile.\n"],
			["VHDL", "Simulated with GHDL.\n"],
			["Pascal", "A small tool written in Delphi.\n"],
			["Pascal", "Open the project in Lazarus and press F9.\n"],
			["AutoHotkey", "A small AHK script for window tiling.\n"],
			["Vim Script", "A colour scheme for Vim.\n"],
			["Vim Script", "A plugin for Neovim that shows the time.\n"],
			["Vim Script", "Install it with vim-plug.\n"],
			["Emacs Lisp", "A package for taking notes in Emacs.\n"],
			["Emacs Lisp", "My elisp configuration.\n"],
			["ShaderLab", "A water shader for Unity.\n"],
			["GDShader", "A dissolve effect for Godot 4.\n"],
			["Blade", "A Laravel app for taking notes.\n"],
			["Ren'Py", "I made this project using renpy, in Visual Studio Code.\n"],
			["Ren'Py", "A visual novel. Open the folder in the Ren'Py launcher.\n"],
			["Ren'Py", "A visual novel.\n\n```renpy\nlabel start:\n```\n"],
		])("%s: %s", (language, body) => {
			expect(made(language, `A small project.\n\n${body}`)).toMatchObject({
				kind: "met",
				summary: `The README names the technology: ${language}.`,
			});
		});

		it.each([
			["Kotlin", "An Android app for taking notes.\n"],
			["Swift", "An iOS app for taking notes.\n"],
			["GDScript", "A game about a duck.\n"],
			["PHP", "A site for taking notes.\n"],
			["Common Lisp", "A tool for taking notes.\n"],
			["Dart", "An Android app for tracking plants.\n"],
			["Solidity", "A voting app for clubs, on the Ethereum chain.\n"],
			["HCL", "The infrastructure of a home cluster, with tofu and rice.\n"],
			["TSQL", "A database of notes, with the tables of a shop.\n"],
			["PLpgSQL", "A database of notes, with the tables of a shop.\n"],
			["Lua", "A game about a duck that I love.\n"],
			["mcfunction", "A Minecraft mod that adds new recipes.\n"],
			["Luau", "A game about a duck and a robot.\n"],
			["Verilog", "A design that runs on an FPGA board.\n"],
			["VHDL", "A small CPU with 16 registers.\n"],
			["Pascal", "A library for reading tables.\n"],
			["AutoHotkey", "A script for window tiling.\n"],
			["Vim Script", "A colour scheme for a text editor.\n"],
			["Vim Script", "My shell and terminal settings.\n"],
			["Emacs Lisp", "A package for taking notes in a text editor.\n"],
			["ShaderLab", "A water effect for a game engine.\n"],
			["ShaderLab", "A shader that bends light.\n"],
			["GDShader", "A dissolve effect for a game engine.\n"],
			["Ren'Py", "A visual novel about a duck.\n"],
			["GDShader", "A triplanar shader for terrain.\n"],
			["Blade", "A web app for taking notes.\n"],
		])("%s still never names it: %s", (language, body) => {
			expect(made(language, `A small project.\n\n${body}`)).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(`it never names ${language}`),
			});
		});
	});

	describe("a language whose name has a symbol in it", () => {
		const named = (language: string, markdown: string) =>
			run("README-TECH", {
				readme: readmeOf(`# T\n\n${markdown}`),
				languages: read({ [language]: 5000 }),
				files: failed({ reason: "timeout" }),
			});

		it.each([
			["C++", "Written in C++.\n"],
			["C++", "Needs a C++17 compiler.\n"],
			["C++", "A header-only library for C/C++ projects.\n"],
			["C++", "A small library.\n\n```cpp\nint x = 1;\n```\n"],
			["C++", "Build it with the cpp toolchain of your choice.\n"],
			["C#", "Written in C#.\n"],
			["C#", "Needs C#12 or later.\n"],
		])("%s is named by the name as written: %s", (language, body) => {
			expect(named(language, body)).toMatchObject({
				kind: "met",
				summary: `The README names the technology: ${language}.`,
			});
		});

		it.each([
			["C++", "Plan C is to start over.\n"],
			["C++", "Options: A, B, C.\n"],
			["C++", "Grade: C+ and a note.\n"],
			["C#", "Plan C is to start over.\n"],
			["C#", "Options: A, B, C.\n"],
		])("%s is not named by a stray letter: %s", (language, body) => {
			expect(named(language, `A small library.\n\n${body}`)).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(`it never names ${language}`),
			});
		});
	});

	it("no names at all says none", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\nA site for lists.\n"),
			languages,
			files,
		});
		expect(result).toMatchObject({
			kind: "notMet",
			evidence: [{ value: "none" }],
		});
	});

	it("reads package.json for names", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\nMade with React and Vite.\n"),
			languages: failed({ reason: "timeout" }),
			files: read({
				"package.json": {
					ok: true as const,
					text: '{"dependencies":{"react":"18"},"devDependencies":{"vite":"5"}}',
					truncated: false,
				},
			}),
		});
		expect(result).toMatchObject({
			kind: "met",
			evidence: [
				{
					label: "The project's packages the README mentions",
					value: "react, vite",
				},
			],
		});
	});

	it("a sentence that says the project uses the words its language goes by, in lower case, names its technology", () => {
		// A project with several runtime packages needs two names; the sentence is what says the stack.
		const result = run("README-TECH", {
			readme: readmeOf(
				"# T\n\nA dashboard.\n\nIt uses sveltekit, and nodejs as its tech stack.\n",
			),
			languages: read({ Svelte: 100 }),
			files: read({
				"package.json": {
					ok: true as const,
					text: '{"dependencies":{"apexcharts":"1","socket.io":"4","uuid":"9"}}',
					truncated: false,
				},
			}),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("uses sveltekit"),
		});
	});

	it("ignores language names that are ordinary words or letters", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\nGo to the shell and press C to continue.\n"),
			languages: read({ Go: 100, Shell: 20, C: 30 }),
			files: failed({ reason: "timeout" }),
		});
		expect(result).toMatchObject({
			kind: "notMet",
			evidence: [{ value: "none" }],
		});
	});

	it("uses the languages alone when the package files could not be read", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\nPython and HTML, nothing else.\n"),
			languages,
			files: failed({ reason: "timeout" }),
		});
		expect(result.kind).toBe("met");
	});

	it("is unavailable when neither the languages nor the package files could be read", () => {
		const why: Why = { reason: "rate-limited" };
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\nA site for lists.\n"),
			languages: failed(why),
			files: failed(why),
		});
		expect(result).toMatchObject({ kind: "unavailable", why });
	});

	it("a built with section needs no languages at all", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\n## Tech stack\n\nPython, Flask and SQLite.\n"),
			languages: failed({ reason: "timeout" }),
			files: failed({ reason: "timeout" }),
		});
		expect(result.kind).toBe("met");
	});
});

describe("every rule that reads the README for how to use it", () => {
	const ids = ["README-SETUP", "README-RUN", "README-TECH"];

	it.each(ids)("%s steps aside when there is no README", (id) => {
		const result = run(id, { readme: failed({ reason: "not-found" }) });
		expect(result).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("README-PRESENT"),
		});
	});

	it.each(ids)("%s is unavailable when the README could not be read", (id) => {
		const result = run(id, { readme: failed({ reason: "timeout" }) });
		expect(result).toMatchObject({ kind: "unavailable" });
	});
});

describe("a README that is a starter's unchanged text", () => {
	const cra =
		starterTemplates
			.find((template) => template.id === "create-react-app")
			?.versions[0]?.lines.join("\n") ?? "";
	const files = read({
		"package.json": {
			ok: true as const,
			text: '{"dependencies":{"react":"18"}}',
			truncated: false,
		},
	});

	it("is not counted as setup, however many sections and commands the starter has", () => {
		const result = runOn("README-SETUP", cra, ["web-app"]);
		expect(result).toMatchObject({
			kind: "borderline",
			summary:
				"The README is the text that came with Create React App: its set-up steps are the starter's, not this project's.",
		});
	});

	it("is not counted as how to run it", () => {
		const result = runOn("README-RUN", cra, ["cli"]);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("its usage steps are the starter's"),
		});
	});

	it("does not name the project's technology", () => {
		const result = run("README-TECH", {
			readme: readmeOf(cra),
			languages: read({ JavaScript: 100 }),
			files,
		});
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(
				"says nothing about what this project is made with",
			),
			evidence: [{ label: "Closest starter", value: "Create React App" }],
		});
	});

	it("still passes when the starter's README links to the Playable URL of a web app", () => {
		const result = runOn("README-SETUP", `${cra}\n\n[Live](${link})\n`, [
			"web-app",
		]);
		expect(result.kind).toBe("met");
	});
});

describe("README-SETUP on a library that says how to add it, and a tool with a one-line installer", () => {
	// Hand-made (synthetic), in the shape of a JVM library and of a tool installed by a script.
	const gradle =
		'```kotlin\nimplementation("org.example:lib-core:$VERSION")\n```';

	it("a Gradle snippet under a heading about use is how a library is set up", () => {
		const result = runOn(
			"README-SETUP",
			`# Lib\n\nA small library for lists.\n\n## How to use it\n\n### Gradle (Kotlin)\n\n${gradle}\n`,
			["library"],
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("adds the project as a dependency"),
			evidence: [
				{
					label: "Dependency declaration",
					value: 'implementation("org.example:lib-core:$VERSION")',
				},
			],
		});
	});

	it("a Maven snippet is one too", () => {
		const result = runOn(
			"README-SETUP",
			"# Lib\n\nA small library.\n\n## Use it\n\n```xml\n<dependency>\n  <groupId>org.example</groupId>\n</dependency>\n```\n",
			["library"],
		);
		expect(result.kind).toBe("met");
	});

	it("an sbt line is one too", () => {
		const result = runOn(
			"README-SETUP",
			'# Lib\n\nA small library.\n\n## Use it\n\n```scala\nlibraryDependencies += "org.example" %% "lib" % "1.0.0"\n```\n',
			["library"],
		);
		expect(result.kind).toBe("met");
	});

	it("a Terraform module block is one too, and a Requirements heading above it is not the set-up", () => {
		const result = runOn(
			"README-SETUP",
			'# Module\n\nA module for keys.\n\n## Usage\n\n```hcl\nmodule "keys" {\n  source = "example/keys/ibm"\n}\n```\n\n## Requirements\n\n| Name | Version |\n|------|---------|\n| terraform | >= 1.9 |\n',
			["library"],
		);
		expect(result).toMatchObject({
			kind: "met",
			evidence: [{ label: "Dependency declaration", value: 'module "keys" {' }],
		});
	});

	it("a source assignment in ordinary code is not a Terraform module", () => {
		const result = runOn(
			"README-SETUP",
			'# Lib\n\nA small library.\n\n## Use it\n\n```python\nsource = "data/input.csv"\n```\n',
			["library"],
		);
		expect(result.kind).toBe("notMet");
	});

	it("ordinary code in a library's README is not a dependency", () => {
		const result = runOn(
			"README-SETUP",
			'# Lib\n\nA small library.\n\n## Use it\n\n```kotlin\nval list = Lib.of("a", "b")\n```\n',
			["library"],
		);
		expect(result.kind).toBe("notMet");
	});

	it("a one-line installer is a set-up command, with no install heading", () => {
		const result = runOn(
			"README-SETUP",
			"# Tool\n\nA small tool for lists.\n\n## Get Tool\n\n```bash\ncurl -fsSL https://example.com/install.sh | bash\n```\n",
			["cli"],
		);
		expect(result).toMatchObject({
			kind: "met",
			evidence: [{ value: "curl -fsSL https://example.com/install.sh | bash" }],
		});
	});

	it("a PowerShell one-liner is one too", () => {
		const result = runOn(
			"README-SETUP",
			"# Tool\n\nA small tool for lists.\n\n## Get Tool\n\n```powershell\nirm https://example.com/install.ps1 | iex\n```\n",
			["cli"],
		);
		expect(result.kind).toBe("met");
	});

	it("a curl command that asks an API is not a set-up command", () => {
		const result = runOn(
			"README-SETUP",
			"# Tool\n\nA small tool for lists.\n\n## Examples\n\n```bash\ncurl -s https://example.com/api/items | jq .\n```\n",
			["cli"],
		);
		expect(result.kind).toBe("notMet");
	});
});

describe("README-SETUP on steps written as a table", () => {
	// Hand-made (synthetic), in the shape of an extension that says how to load it in each browser.
	const steps =
		"| Browser | Steps |\n|---|---|\n| Chrome | Open the extensions page and load the folder. |\n| Firefox | Open the debugging page and load the manifest. |\n";

	it("a table with a row for each browser under an install heading is met", () => {
		const result = runOn(
			"README-SETUP",
			`# Clip\n\nCopies a page as text.\n\n## Install\n\nIt is not in the stores yet.\n\n${steps}`,
			["browser-extension"],
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: 'The section "Install" explains the setup (2 table rows).',
		});
	});

	it("a table of what to have is not steps", () => {
		const result = runOn(
			"README-SETUP",
			`# Clip\n\nCopies a page as text.\n\n## Requirements\n\n${steps}`,
			["cli"],
		);
		expect(result.kind).toBe("notMet");
	});

	it("a table with one row is not a list of steps", () => {
		const result = runOn(
			"README-SETUP",
			"# Clip\n\nCopies a page as text.\n\n## Install\n\n| Browser | Steps |\n|---|---|\n| Chrome | Load the folder. |\n",
			["cli"],
		);
		expect(result.kind).toBe("notMet");
	});

	it("a table under a heading that is not about setup is not counted", () => {
		const result = runOn(
			"README-SETUP",
			`# Clip\n\nCopies a page as text.\n\n## Features\n\n${steps}`,
			["cli"],
		);
		expect(result.kind).toBe("notMet");
	});
});

describe("a downloaded app whose set-up section links to the download", () => {
	const release =
		"https://github.com/o/r/releases/latest/download/App-setup.exe";
	const download = `# App\n\nA small desktop tool.\n\n## Download\n\n[**Download App for Windows**](${release}) (10 and 11).\n\nWindows warns about an unknown publisher: click More info, then Run anyway.\n`;

	it.each([
		["a link to an installer on GitHub", release],
		["a link to the releases page", "https://github.com/o/r/releases"],
		[
			"a link to a disk image on another host",
			"https://example.org/App-1.0.dmg",
		],
		["a link to an app package", "https://example.org/files/app.AppImage"],
		["a link to a zip of the build", "https://example.org/build/app-win64.zip"],
	])("README-SETUP: %s is the set-up of a desktop app", (_name, url) => {
		const result = runOn(
			"README-SETUP",
			`# App\n\nA tool.\n\n## Download\n\n[Get it](${url})\n`,
			["desktop-app"],
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining(
				'The section "Download" links to the download ("Get it")',
			),
			evidence: [
				{ label: "Link to the download", value: `Get it (${url})` },
				{ label: "Section", value: "Download" },
				{ label: "Holds" },
			],
		});
	});

	it("README-SETUP: a game for download is set up the same way", () => {
		expect(runOn("README-SETUP", download, ["game-download"]).kind).toBe("met");
		expect(runOn("README-SETUP", download, ["game-platform"]).kind).toBe("met");
	});

	it("README-SETUP: a mod or plugin is set up by downloading it, from its listing or a release", () => {
		for (const url of [
			"https://modrinth.com/mod/some-mod",
			"https://github.com/o/r/releases/latest",
			"https://example.org/files/some-mod-1.0.jar.zip",
		]) {
			const result = runOn(
				"README-SETUP",
				`# Mod\n\nA mod.\n\n## Download\n\n[Get it](${url})\n`,
				["mod-plugin"],
			);
			expect(result).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("links to the download"),
			});
		}
		expect(runOn("README-SETUP", download, ["mod-plugin", "cli"]).kind).toBe(
			"notMet",
		);
	});

	it("README-SETUP: a desktop app that is also a web app is still met by its download link", () => {
		expect(
			runOn("README-SETUP", download, ["desktop-app", "web-app"]).kind,
		).toBe("met");
	});

	it("README-SETUP: a command line tool, or a desktop app that is also one, still needs its commands", () => {
		expect(runOn("README-SETUP", download, ["cli"]).kind).toBe("notMet");
		expect(runOn("README-SETUP", download, ["desktop-app", "cli"]).kind).toBe(
			"notMet",
		);
		expect(runOn("README-SETUP", download, ["library"]).kind).toBe("notMet");
	});

	it("README-SETUP: a download section with no link is still prose with no steps", () => {
		const result = runOn(
			"README-SETUP",
			"# App\n\nA tool.\n\n## Download\n\nGet the installer from our website and run it.\n",
			["desktop-app"],
		);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining('"Download" has no commands'),
		});
	});

	it("README-SETUP: a download link under another heading is not the set-up", () => {
		const result = runOn(
			"README-SETUP",
			`# App\n\nA tool.\n\n## About\n\nSee the [releases](https://github.com/o/r/releases).\n`,
			["desktop-app"],
		);
		expect(result.kind).toBe("notMet");
	});

	it("README-SETUP: commands in the section still show the commands, not the link", () => {
		const result = runOn(
			"README-SETUP",
			`# App\n\n## Installation\n\n[Download](${release})\n\n${code("./App --install")}\n`,
			["desktop-app"],
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("explains the setup"),
		});
	});

	it("README-RUN: the download link is a warning, since nothing says how to start it", () => {
		const result = runOn("README-RUN", download, ["desktop-app"]);
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("links to the download"),
		});
	});

	it("README-RUN: a usage section still makes it met, and a cli with a download link still fails", () => {
		expect(
			runOn(
				"README-RUN",
				`${download}\n## Usage\n\nOpen it from the Start menu and press New.\n`,
				["desktop-app"],
			).kind,
		).toBe("met");
		expect(runOn("README-RUN", download, ["cli"]).kind).toBe("notMet");
	});
});

describe("a downloaded app whose README links its own installer outside a set-up section", () => {
	// The shapes of `triple6xseven/ReflexCore` (a button in the opening, a reference-style link) and
	// `C-NAUDE/Engineering-Workspace-Releases` (a section named "Windows packages"): hand-made text.
	const own = "https://github.com/o/r/releases/download/v1.0.0/App-Setup.exe";
	const button = `# App\n\n**[Download App for Windows](${own})** · [Notes](#notes)\n\nA small desktop tool.\n\n## Notes\n\nIt keeps notes.\n`;

	it("README-SETUP: a download button in the opening is the set-up of a desktop app", () => {
		// The title's section is the whole README, so no section is named: the link is the only evidence.
		expect(runOn("README-SETUP", button, ["desktop-app"])).toMatchObject({
			kind: "met",
			summary:
				'The README links to the download ("Download App for Windows"), which is how this project is set up.',
			evidence: [{ label: "Link to the download", value: expect.any(String) }],
		});
	});

	it("README-SETUP: a section named for the packages that links the installers is named", () => {
		const result = runOn(
			"README-SETUP",
			`# App\n\nA small desktop tool.\n\n## Windows packages\n\n- [Installer](${own})\n- [Portable build](https://github.com/o/r/releases/download/v1.0.0/App-portable.zip)\n`,
			["desktop-app"],
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining('The section "Windows packages" links'),
			evidence: [
				{ label: "Link to the download" },
				{ label: "Section", value: "Windows packages" },
				{ label: "Holds" },
			],
		});
	});

	it.each([
		[
			"a reference-style link",
			`# App\n\n[Download for Windows][setup]\n\nA small desktop tool.\n\n[setup]: ${own}\n`,
		],
		[
			"a link written relative to the README",
			"# App\n\n[Download](../../releases/latest/download/App.dmg)\n\nA small desktop tool.\n",
		],
		[
			"an image that links the installer",
			`# App\n\n[<img src="get.png" alt="Get it">](${own})\n\nA small desktop tool.\n`,
		],
	])("README-SETUP: %s counts", (_name, markdown) => {
		expect(runOn("README-SETUP", markdown, ["desktop-app"]).kind).toBe("met");
	});

	it("README-RUN: asks for a line on how to open it, as for a download under a set-up heading", () => {
		expect(runOn("README-RUN", button, ["desktop-app"])).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("The README links to the download"),
		});
	});

	it.each([
		[
			"an installer of another project",
			"# App\n\nA small desktop tool. Needs [FFmpeg](https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg.exe).\n",
		],
		[
			"the releases page in a badge",
			"# App\n\n[![Release](https://img.shields.io/github/v/release/o/r)](https://github.com/o/r/releases/latest)\n\nA small desktop tool.\n",
		],
		[
			"an archive of the project's own release",
			"# App\n\n[Source](https://github.com/o/r/releases/download/v1.0.0/app-src.zip)\n\nA small desktop tool.\n",
		],
		["no link at all", "# App\n\nA small desktop tool. Get App-Setup.exe.\n"],
	])("README-SETUP: %s is not the set-up", (_name, markdown) => {
		expect(runOn("README-SETUP", markdown, ["desktop-app"]).kind).toBe(
			"notMet",
		);
	});

	it("README-SETUP: a command line tool, or a desktop app that is also one, still needs its commands", () => {
		expect(runOn("README-SETUP", button, ["cli"]).kind).toBe("notMet");
		expect(runOn("README-SETUP", button, ["desktop-app", "cli"]).kind).toBe(
			"notMet",
		);
	});
});

describe("README-RUN: a section of shortcuts says how an app is used", () => {
	it.each(["Shortcuts", "Keyboard Shortcuts", "Hotkeys"])(
		"%s with words under it is met",
		(heading) => {
			const result = runOn(
				"README-RUN",
				`# App\n\nA desktop tool.\n\n## ${heading}\n\nPress Alt+S for settings and Ctrl+Enter to answer the last question.\n`,
				["desktop-app"],
			);
			expect(result).toMatchObject({
				kind: "met",
				summary: `The section "${heading}" explains how to use the project.`,
			});
		},
	);
});

describe("README-TECH counts each name once", () => {
	it("a language and a package with the same name in another case are one name", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# T\n\nTypeScript all the way.\n"),
			languages: read({ TypeScript: 900 }),
			files: read({
				"package.json": {
					ok: true as const,
					text: '{"dependencies":{"typescript":"5","vite":"5"}}',
					truncated: false,
				},
			}),
		});
		expect(result).toMatchObject({
			kind: "notMet",
			evidence: [{ value: "TypeScript" }],
		});
	});
});

describe("README-TECH: the bar is what the project runs with, not what builds it", () => {
	const manifest = (groups: Record<string, Record<string, string>>) => ({
		"package.json": {
			ok: true as const,
			text: JSON.stringify(groups),
			truncated: false,
		},
	});
	const tooling = { husky: "9", prettier: "3", concurrently: "9", vite: "5" };

	it("a component library whose runtime needs nothing but its language is met by naming one thing it is made with", () => {
		const result = run("README-TECH", {
			readme: readmeOf(
				"# Buttons\n\nA small set of components for Vue 3 apps.\n",
			),
			languages: read({ TypeScript: 900 }),
			files: read(manifest({ devDependencies: { ...tooling, vue: "3" } })),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: "The README names the technology: vue.",
		});
	});

	it("the same library is told it names nothing when it names none of what it lists", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# Buttons\n\nA small set of components.\n"),
			languages: read({ TypeScript: 900 }),
			files: read(manifest({ devDependencies: { ...tooling, vue: "3" } })),
		});
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("it never names TypeScript"),
		});
	});

	it("an app with two runtime packages and its language still needs two names, and one is told so", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# Notes\n\nA notes server with an Express endpoint.\n"),
			languages: read({ JavaScript: 900 }),
			files: read(
				manifest({
					dependencies: { express: "4", dotenv: "16" },
					devDependencies: tooling,
				}),
			),
		});
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(
				"fewer than two of its languages or packages are named",
			),
		});
	});

	it("a project that lists only tools to build it is judged by those", () => {
		const result = run("README-TECH", {
			readme: readmeOf("# Notes\n\nA notes tool with husky hooks.\n"),
			languages: read({}),
			files: read(manifest({ devDependencies: tooling })),
		});
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(
				"fewer than two of its languages or packages are named",
			),
		});
	});
});

describe("README-SETUP: a documentation section that sends the reader to the installation page", () => {
	const types: ProjectType[] = ["library"];
	const readme = (body: string) =>
		runOn("README-SETUP", `# T\n\nA small tool.\n\n${body}\n`, types);

	it("is a warning, naming the installation link, when no set-up section of the README says anything", () => {
		const result = readme(
			"## Documentation\n\nStart at [docs/README.md](docs/README.md).\n\n### The basics\n\n- [Requirements](docs/requirements.md): what to have.\n- [Installation](docs/installation.md): a spec per plugin manager.\n- [Quickstart](docs/quickstart.md): the first thing to run.",
		);
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining(
				'The section "Documentation" sends the reader to "Installation" for the set-up steps and shows none of them',
			),
			evidence: [
				{
					label: "Link to the steps",
					value: "Installation (docs/installation.md)",
				},
				{ label: "Section", value: "Documentation" },
				expect.objectContaining({ label: "Holds" }),
			],
		});
	});

	it("prefers a link whose text says installation to one that only has it in its address", () => {
		const result = readme(
			"## Documentation\n\n- [Requirements](docs/installation.md#requirements)\n- [Installation](docs/installation.md)",
		);
		expect(result).toMatchObject({
			evidence: expect.arrayContaining([
				expect.objectContaining({
					label: "Link to the steps",
					value: "Installation (docs/installation.md)",
				}),
			]),
		});
	});

	it("falls back to the first link to written instructions when none is about installation", () => {
		const result = readme(
			"## Docs\n\nSee [the reference](docs/reference.md) and [the changelog](CHANGELOG.md).",
		);
		expect(result).toMatchObject({
			kind: "borderline",
			evidence: [
				{ value: "the reference (docs/reference.md)" },
				{ value: "Docs" },
				expect.anything(),
			],
		});
	});

	it("is the same reading for a hosted documentation site worded as documentation", () => {
		expect(
			readme(
				"## Documentation\n\nRead [the documentation](https://t.example/docs).",
			).kind,
		).toBe("borderline");
	});

	it("does not count a link under a heading that is not about documentation", () => {
		expect(
			readme(
				"## Contributing\n\nThe [installation notes](docs/installation.md) are for developers.",
			).kind,
		).toBe("notMet");
	});

	it("does not count a documentation section with only links to tools or places in the README", () => {
		expect(
			readme(
				"## Documentation\n\nBuilt on [Node.js](https://nodejs.org). See [usage](#usage).",
			).kind,
		).toBe("notMet");
	});

	it("is beaten by commands in a set-up section: it is met", () => {
		expect(
			readme(
				`## Documentation\n\nSee [Installation](docs/installation.md).\n\n## Installation\n\n${code("npm install")}`,
			).kind,
		).toBe("met");
	});

	it("is a failure as before when there is no documentation section at all", () => {
		expect(readme("## Usage\n\nCall it.").kind).toBe("notMet");
	});
});
