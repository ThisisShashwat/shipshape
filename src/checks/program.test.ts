// The predicates of a program's rules on synthetic facts (hand-made, not recorded repositories).
import { describe, expect, it } from "vitest";
import type { Facts } from "../model/facts.ts";
import type { Outcome } from "../model/outcome.ts";
import type { Predicate, ProgramRule } from "../model/program.ts";
import { decide, evaluate } from "./program.ts";
import {
	factsOf,
	failed,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "./test-facts.ts";

const kindOf = (predicate: Predicate, facts: Facts): Outcome["kind"] =>
	evaluate(predicate, facts).kind;

const summaryOf = (predicate: Predicate, facts: Facts): string =>
	evaluate(predicate, facts).summary;

/** A tree of files with sizes: each entry is a path and its bytes. */
function sizedTree(
	entries: Record<string, number>,
	truncated = false,
): Facts["tree"] {
	return read({
		entries: Object.entries(entries).map(([path, size]) => ({
			path,
			type: "blob" as const,
			size,
		})),
		truncated,
		empty: false,
	});
}

const languages = (bytes: Record<string, number>) => ({
	languages: read(bytes),
});

describe("languagesWithin", () => {
	const web: Predicate = {
		kind: "languagesWithin",
		allowed: ["HTML", "CSS", "JavaScript"],
		minShare: 0.1,
	};

	it("is met when every language that counts is allowed, whatever the case", () => {
		const facts = factsOf(
			languages({ javascript: 6000, HTML: 3000, CSS: 1000 }),
		);
		expect(kindOf(web, facts)).toBe("met");
	});

	it("does not count a language under the share (a build script beside the code)", () => {
		const facts = factsOf(languages({ JavaScript: 9500, Shell: 500 }));
		expect(kindOf(web, facts)).toBe("met");
	});

	it("is not met when a language over the share is not allowed, and names it with its share", () => {
		const facts = factsOf(languages({ TypeScript: 6000, JavaScript: 4000 }));
		const outcome = evaluate(web, facts);
		expect(outcome.kind).toBe("notMet");
		expect(outcome.summary).toContain("TypeScript 60%");
		expect(outcome.summary).not.toContain("JavaScript 40%");
	});

	it("is a borderline for a repository GitHub names no language for", () => {
		expect(kindOf(web, factsOf(languages({})))).toBe("borderline");
	});

	it("is unavailable when the languages could not be read", () => {
		const facts = factsOf({ languages: failed({ reason: "timeout" }) });
		expect(kindOf(web, facts)).toBe("unavailable");
	});

	it("steps aside when the Code URL is not a repository link", () => {
		const facts = factsOf({
			languages: failed({ reason: "invalid-link", detail: "x" }),
		});
		expect(kindOf(web, facts)).toBe("notApplicable");
	});
});

describe("filesPresent and filesAbsent", () => {
	const wantsBom: Predicate = { kind: "filesPresent", globs: ["bom.csv"] };
	const noBuild: Predicate = {
		kind: "filesAbsent",
		globs: ["vite.config.*", "webpack.config.*"],
	};

	it("finds a file by name in any folder", () => {
		const facts = factsOf({ tree: read(treeOf("README.md", "pcb/BOM.csv")) });
		expect(kindOf(wantsBom, facts)).toBe("met");
		expect(summaryOf(wantsBom, facts)).toContain("pcb/BOM.csv");
	});

	it("is not met when no file has the name", () => {
		const facts = factsOf({ tree: read(treeOf("README.md", "parts.csv")) });
		expect(kindOf(wantsBom, facts)).toBe("notMet");
	});

	it("does not look inside other people's code", () => {
		const facts = factsOf({
			tree: read(treeOf("index.html", "node_modules/pkg/vite.config.js")),
		});
		expect(kindOf(noBuild, facts)).toBe("met");
	});

	it("does not count a folder as a file", () => {
		const facts = factsOf({ tree: read(treeOf("vite.config.ts/")) });
		expect(kindOf(noBuild, facts)).toBe("met");
	});

	it("is not met for an absent rule when a file is there", () => {
		const facts = factsOf({ tree: read(treeOf("src/vite.config.ts")) });
		expect(kindOf(noBuild, facts)).toBe("notMet");
		expect(summaryOf(noBuild, facts)).toContain("src/vite.config.ts");
	});

	it("is a borderline, not a verdict, when GitHub cut the list and the file is not in the part read", () => {
		const cut = { ...treeOf("README.md"), truncated: true };
		expect(kindOf(wantsBom, factsOf({ tree: read(cut) }))).toBe("borderline");
		expect(kindOf(noBuild, factsOf({ tree: read(cut) }))).toBe("borderline");
	});

	it("is still met when a cut list holds the file", () => {
		const cut = { ...treeOf("bom.csv"), truncated: true };
		expect(kindOf(wantsBom, factsOf({ tree: read(cut) }))).toBe("met");
	});

	it("is unavailable when the files could not be read", () => {
		const facts = factsOf({ tree: failed({ reason: "rate-limited" }) });
		expect(kindOf(wantsBom, facts)).toBe("unavailable");
		expect(kindOf(noBuild, facts)).toBe("unavailable");
	});

	it("names a few patterns in full, and many by the first three and a count", () => {
		const facts = factsOf({ tree: read(treeOf("README.md")) });
		expect(summaryOf(noBuild, facts)).toBe(
			"The repository has no file named vite.config.* or webpack.config.*.",
		);
		const dozen: Predicate = {
			kind: "filesAbsent",
			globs: ["a.*", "b.*", "c.*", "d.*", "e.*", "f.*"],
		};
		expect(summaryOf(dozen, facts)).toBe(
			"The repository has no file named a.*, b.*, c.* and 3 more.",
		);
	});

	describe("a pattern that starts with a slash", () => {
		const wantsLicense: Predicate = {
			kind: "filesPresent",
			globs: ["/license", "/license.*"],
		};

		it("finds a file at the top only, so code called license is not a license", () => {
			const code = factsOf({
				tree: read(treeOf("README.md", "src/license.ts", "docs/LICENSE")),
			});
			expect(kindOf(wantsLicense, code)).toBe("notMet");
			const top = factsOf({ tree: read(treeOf("README.md", "LICENSE.md")) });
			expect(kindOf(wantsLicense, top)).toBe("met");
			expect(summaryOf(wantsLicense, top)).toContain("LICENSE.md");
		});

		it("says in the failure that the names are the ones at the top, without the slashes", () => {
			const facts = factsOf({ tree: read(treeOf("README.md")) });
			expect(summaryOf(wantsLicense, facts)).toBe(
				"The repository has no file named license or license.* at the top.",
			);
		});

		it("keeps the patterns as written for a rule that mixes top and any-folder patterns", () => {
			const mixed: Predicate = {
				kind: "filesPresent",
				globs: ["/license", "notice.*"],
			};
			expect(
				summaryOf(mixed, factsOf({ tree: read(treeOf("README.md")) })),
			).toBe("The repository has no file named /license or notice.*.");
		});
	});
});

describe("sizeAtMostKb", () => {
	const code: Predicate = {
		kind: "sizeAtMostKb",
		kb: 10,
		among: ["*.html", "*.css", "*.js"],
	};

	it("is met at exactly 10,000 bytes and counts only the files it names", () => {
		const facts = factsOf({
			tree: sizedTree({
				"index.html": 6000,
				"app.js": 4000,
				"photo.png": 90000,
			}),
		});
		const outcome = evaluate(code, facts);
		expect(outcome.kind).toBe("met");
		expect(outcome.summary).toContain("10000 bytes");
	});

	it("is a borderline between 10,000 and 10,240 bytes, where a kilobyte could be either", () => {
		const facts = factsOf({
			tree: sizedTree({ "index.html": 6000, "app.js": 4100 }),
		});
		expect(kindOf(code, facts)).toBe("borderline");
	});

	it("is not met over 10,240 bytes", () => {
		const facts = factsOf({
			tree: sizedTree({ "index.html": 6000, "app.js": 4241 }),
		});
		expect(kindOf(code, facts)).toBe("notMet");
	});

	it("is not met by a cut list that is already over, and a borderline when it is under", () => {
		const over = factsOf({ tree: sizedTree({ "app.js": 20000 }, true) });
		const under = factsOf({ tree: sizedTree({ "app.js": 100 }, true) });
		expect(kindOf(code, over)).toBe("notMet");
		expect(kindOf(code, under)).toBe("borderline");
	});

	it("lists the largest files in the evidence", () => {
		const facts = factsOf({
			tree: sizedTree({ "a.js": 100, "b.js": 300, "c.js": 200, "d.js": 50 }),
		});
		const largest = evaluate(code, facts);
		expect(
			"evidence" in largest &&
				largest.evidence.find(({ label }) => label === "Largest")?.value,
		).toBe("b.js (300 bytes), c.js (200 bytes), a.js (100 bytes)");
	});

	it("takes `**` as every file", () => {
		const every: Predicate = { kind: "sizeAtMostKb", kb: 1, among: ["**"] };
		const facts = factsOf({
			tree: sizedTree({ "a.js": 600, "docs/readme.md": 600 }),
		});
		expect(kindOf(every, facts)).toBe("notMet");
	});

	it("is unavailable when the files could not be read", () => {
		const facts = factsOf({ tree: failed({ reason: "timeout" }) });
		expect(kindOf(code, facts)).toBe("unavailable");
	});
});

describe("dependenciesPresent and dependenciesAbsent", () => {
	const manifest = (text: string) =>
		read({ "package.json": { ok: true as const, text, truncated: false } });
	const withDeps = (deps: Record<string, string>): Partial<Facts> => ({
		files: manifest(JSON.stringify({ dependencies: deps })),
	});

	const wantsThree: Predicate = {
		kind: "dependenciesPresent",
		names: ["three"],
	};
	const noFrameworks: Predicate = {
		kind: "dependenciesAbsent",
		names: ["react", "vue", "@tailwindcss/*", "tailwindcss"],
	};

	it("finds a package that is declared", () => {
		const facts = factsOf(withDeps({ three: "^0.170.0", vite: "^6" }));
		expect(kindOf(wantsThree, facts)).toBe("met");
	});

	it("is not met when the package files do not declare it", () => {
		const facts = factsOf(withDeps({ vite: "^6" }));
		expect(kindOf(wantsThree, facts)).toBe("notMet");
	});

	it("is not met when there is no package file at all", () => {
		const facts = factsOf({ files: read({}) });
		expect(kindOf(wantsThree, facts)).toBe("notMet");
	});

	it("reads requirements.txt as well", () => {
		const facts = factsOf({
			files: read({
				"requirements.txt": {
					ok: true as const,
					text: "Flask==3.0\nrequests\n",
					truncated: false,
				},
			}),
		});
		expect(
			kindOf({ kind: "dependenciesPresent", names: ["flask"] }, facts),
		).toBe("met");
	});

	it("is met for an absent rule when none of the named packages is declared", () => {
		const facts = factsOf(withDeps({ three: "^0.170.0" }));
		expect(kindOf(noFrameworks, facts)).toBe("met");
	});

	it("is met for an absent rule when there is no package file", () => {
		const facts = factsOf({ files: read({}) });
		expect(kindOf(noFrameworks, facts)).toBe("met");
		expect(summaryOf(noFrameworks, facts)).toContain("declares no packages");
	});

	it("is not met for an absent rule on a named package, and on a whole scope", () => {
		expect(
			kindOf(noFrameworks, factsOf(withDeps({ react: "^19", three: "1" }))),
		).toBe("notMet");
		const scoped = factsOf(withDeps({ "@tailwindcss/vite": "^4" }));
		expect(kindOf(noFrameworks, scoped)).toBe("notMet");
		expect(summaryOf(noFrameworks, scoped)).toContain("@tailwindcss/vite");
	});

	it("does not match a package that only starts like a name", () => {
		const facts = factsOf(withDeps({ "react-dom-lite-thing": "1" }));
		expect(kindOf(noFrameworks, facts)).toBe("met");
	});

	it("is unavailable when the package files could not be read", () => {
		const facts = factsOf({ files: failed({ reason: "rate-limited" }) });
		expect(kindOf(wantsThree, facts)).toBe("unavailable");
		expect(kindOf(noFrameworks, facts)).toBe("unavailable");
	});
});

describe("topicsAtLeast", () => {
	const wantsOne: Predicate = { kind: "topicsAtLeast", count: 1 };

	it("is met with a topic and names it", () => {
		const facts = factsOf({
			repo: read(repoFacts({ topics: ["hardware", "pcb"] })),
		});
		expect(kindOf(wantsOne, facts)).toBe("met");
		expect(summaryOf(wantsOne, facts)).toContain("hardware, pcb");
	});

	it("is not met with none", () => {
		const facts = factsOf({ repo: read(repoFacts({ topics: [] })) });
		expect(summaryOf(wantsOne, facts)).toBe("The repository has no topics.");
	});

	it("counts the topics when more are asked for", () => {
		const facts = factsOf({ repo: read(repoFacts({ topics: ["a"] })) });
		expect(summaryOf({ kind: "topicsAtLeast", count: 3 }, facts)).toBe(
			"The repository has 1 of the 3 topics the program asks for.",
		);
	});

	it("is unavailable when the repository could not be read", () => {
		const facts = factsOf({ repo: failed({ reason: "not-found" }) });
		expect(kindOf(wantsOne, facts)).toBe("unavailable");
	});
});

describe("hostIn and hostNotIn", () => {
	const onModrinth: Predicate = { kind: "hostIn", hosts: ["modrinth.com"] };
	const notRender: Predicate = {
		kind: "hostNotIn",
		hosts: ["onrender.com", "*.onrender.com"],
	};
	// `factsOf` classifies the Playable URL of the submission it is given.
	const factsFor = (playableUrl: string): Facts =>
		factsOf({ submission: { codeUrl: "https://github.com/o/r", playableUrl } });

	it("accepts a host in the list, with www and any case", () => {
		expect(kindOf(onModrinth, factsFor("https://www.Modrinth.com/mod/x"))).toBe(
			"met",
		);
	});

	it("is not met for a host that is not in the list", () => {
		const outcome = evaluate(onModrinth, factsFor("https://example.com/x"));
		expect(outcome.kind).toBe("notMet");
		expect(outcome.summary).toContain("example.com");
	});

	it("rules out a host and every subdomain of it", () => {
		expect(kindOf(notRender, factsFor("https://app.onrender.com/"))).toBe(
			"notMet",
		);
		expect(kindOf(notRender, factsFor("https://onrender.com/"))).toBe("notMet");
		expect(kindOf(notRender, factsFor("https://o.github.io/r/"))).toBe("met");
	});

	it("steps aside when there is no Playable URL", () => {
		expect(kindOf(onModrinth, factsFor(""))).toBe("notApplicable");
		expect(kindOf(notRender, factsFor("not a link"))).toBe("notApplicable");
	});
});

describe("the README predicates", () => {
	const mentions: Predicate = {
		kind: "readmeMentions",
		words: ["horizons"],
	};
	const section: Predicate = {
		kind: "readmeSection",
		words: ["steps to reproduce", "reproduce"],
	};
	const pictures: Predicate = { kind: "readmeImagesAtLeast", count: 2 };

	it("finds a word in the text of the README, ignoring case", () => {
		const facts = factsOf({
			readme: readmeOf("# Tool\n\nMade for Horizons, a program.\n"),
		});
		expect(kindOf(mentions, facts)).toBe("met");
	});

	it("is not met when no word is there", () => {
		const facts = factsOf({ readme: readmeOf("# Tool\n\nA tool.\n") });
		expect(kindOf(mentions, facts)).toBe("notMet");
	});

	it("finds a phrase in a heading, and not in the body", () => {
		const inHeading = factsOf({
			readme: readmeOf("# T\n\n## Steps to Reproduce\n\n1. Solder it.\n"),
		});
		const inBody = factsOf({
			readme: readmeOf("# T\n\n## About\n\nSteps to reproduce are below.\n"),
		});
		expect(kindOf(section, inHeading)).toBe("met");
		expect(summaryOf(section, inHeading)).toContain("Steps to Reproduce");
		expect(kindOf(section, inBody)).toBe("notMet");
	});

	it("counts pictures and not badges", () => {
		const two = factsOf({
			readme: readmeOf(
				"# T\n\n![build](https://img.shields.io/badge/a-b-green)\n\n![a](a.png)\n\n![b](b.png)\n",
			),
		});
		const one = factsOf({
			readme: readmeOf(
				"# T\n\n![build](https://img.shields.io/badge/a-b-green)\n\n![a](a.png)\n",
			),
		});
		expect(kindOf(pictures, two)).toBe("met");
		expect(kindOf(pictures, one)).toBe("notMet");
		expect(summaryOf(pictures, one)).toContain(
			"1 picture, and the program asks for 2",
		);
	});

	it("steps aside for a repository with no README, which README-PRESENT reports", () => {
		const facts = factsOf({
			repo: read(repoFacts()),
			readme: failed({ reason: "not-found" }),
		});
		expect(kindOf(mentions, facts)).toBe("notApplicable");
	});

	it("is unavailable when the README could not be read", () => {
		const facts = factsOf({ readme: failed({ reason: "timeout" }) });
		expect(kindOf(section, facts)).toBe("unavailable");
	});

	it("asks a person instead of failing for a README that is not in English", () => {
		const spanish = `# Proyecto\n\n${"Esta herramienta sirve para organizar las tareas de la casa y de la escuela. ".repeat(12)}\n\n## Instalación\n\nCorre el programa.\n`;
		const facts = factsOf({ readme: readmeOf(spanish) });
		expect(kindOf(section, facts)).toBe("unavailable");
		expect(kindOf(mentions, facts)).toBe("unavailable");
	});

	it("still passes for a README that is not in English when the word is there", () => {
		const spanish = `# Proyecto\n\n${"Esta herramienta sirve para organizar las tareas de la casa y de la escuela. ".repeat(12)}\n\nHecho para Horizons.\n`;
		expect(kindOf(mentions, factsOf({ readme: readmeOf(spanish) }))).toBe(
			"met",
		);
	});
});

describe("decide: a rule with a candidate", () => {
	const rule: ProgramRule = {
		id: "PROG-X-1",
		title: "A bill of materials in the README",
		level: "required",
		appliesTo: "all",
		predicate: { kind: "readmeSection", words: ["bom", "bill of materials"] },
		candidate: {
			predicate: { kind: "readmeSection", words: ["lista de materiales"] },
			asks: "Is the list under that heading?",
		},
		fix: "Add a BOM heading.",
		says: "A BOM in the README.",
	};
	const spanishProse =
		"Esta herramienta sirve para organizar las tareas. ".repeat(30);
	const spanish = (heading: string) =>
		factsOf({
			readme: readmeOf(
				`# Proyecto\n\n${spanishProse}\n\n## ${heading}\n\nUno.\n`,
			),
		});

	it("is a question when the words are not found and the candidate is", () => {
		const facts = factsOf({
			readme: readmeOf("# T\n\n## Lista de materiales\n\n| A | 1 |\n"),
		});
		expect(decide(rule, facts).outcome.kind).toBe("needsPerson");
		expect(decide(rule, facts).asks).toBe("Is the list under that heading?");
	});

	it("is a question for a README the English words cannot judge when the candidate is found in it", () => {
		const { outcome, asks } = decide(rule, spanish("Lista de materiales"));
		expect(outcome.kind).toBe("needsPerson");
		expect(outcome.summary).toContain("does not look like it is in English");
		expect(outcome.summary).toContain("Lista de materiales");
		expect(asks).toBe("Is the list under that heading?");
	});

	it("is a question made from the rule's title for such a README when the candidate is not found either", () => {
		const { outcome, asks } = decide(rule, spanish("Instalación"));
		expect(outcome.kind).toBe("needsPerson");
		expect(outcome.summary).toContain("does not look like it is in English");
		expect(outcome.summary).toContain("Please read the README and decide");
		expect(asks).toBe(
			'Reading the README yourself, does the project meet this rule: "A bill of materials in the README"?',
		);
	});

	it("is a question made from the title for a rule with no candidate", () => {
		const { candidate: _, ...plain } = rule;
		const { outcome, asks } = decide(plain, spanish("Instalación"));
		expect(outcome.kind).toBe("needsPerson");
		expect(asks).toContain("A bill of materials in the README");
	});

	it("keeps what the rule looked for among the evidence of a question made from the title", () => {
		const { outcome } = decide(rule, spanish("Instalación"));
		if (outcome.kind !== "needsPerson") throw new Error("not a question");
		expect(outcome.evidence.map((item) => item.label)).toEqual([
			"Language of the README",
			"The rule looked for",
			"Looked for",
			"Headings",
		]);
	});

	it("is not met, as before, when neither is found in a README in English", () => {
		const facts = factsOf({
			readme: readmeOf("# T\n\n## Usage\n\nPlug it.\n"),
		});
		expect(decide(rule, facts)).toEqual({
			outcome: expect.objectContaining({ kind: "notMet" }),
		});
	});

	it("asks nothing of a README that could not be read at all, which is no matter of language", () => {
		const facts = factsOf({ readme: failed({ reason: "timeout" }) });
		expect(decide(rule, facts)).toEqual({
			outcome: expect.objectContaining({ kind: "unavailable" }),
		});
	});

	it("asks nothing of a rule that does not read the README", () => {
		const files: ProgramRule = {
			...rule,
			predicate: { kind: "filesPresent", globs: ["*.csv"] },
			candidate: undefined,
		};
		expect(decide(files, spanish("Instalación")).asks).toBeUndefined();
	});

	it("stays met when the rule's own words are found, without looking at the candidate", () => {
		const facts = factsOf({
			readme: readmeOf("# T\n\n## BOM\n\n## Lista de materiales\n"),
		});
		expect(decide(rule, facts)).toEqual({
			outcome: expect.objectContaining({ kind: "met" }),
		});
	});

	it("lists the evidence that both tests show once", () => {
		const facts = factsOf({
			readme: readmeOf("# T\n\n## Lista de materiales\n\n| A | 1 |\n"),
		});
		const { outcome } = decide(rule, facts);
		if (outcome.kind !== "needsPerson") throw new Error("not a question");
		const headings = outcome.evidence.filter(
			(item) => item.label === "Headings",
		);
		expect(headings).toHaveLength(1);
		expect(outcome.evidence.map((item) => item.label)).toEqual([
			"Looked for",
			"Headings",
			"Looked for",
		]);
	});
});
