import { describe, expect, it } from "vitest";
import { ruleById } from "../catalogue/index.ts";
import type { Why } from "../model/fact.ts";
import type { Outcome } from "../model/outcome.ts";
import { licenseChecks } from "./license.ts";
import {
	contextOf,
	failed,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "./test-facts.ts";

// All facts here are hand-made (synthetic).
function outcome(id: string, overrides: Parameters<typeof contextOf>[0]) {
	const check = licenseChecks[id];
	if (!check) throw new Error(`no check ${id}`);
	return check(contextOf(overrides));
}

const evidenceText = (o: Outcome) =>
	"evidence" in o
		? o.evidence.map((e) => `${e.label}: ${e.value}`).join("\n")
		: "";

const timeout: Why = { reason: "timeout" };
const noLicenseFile = read(treeOf("README.md", "app.py"));

describe("LIC-PRESENT with no license anywhere", () => {
	const nothing = (codeUrl: string) =>
		evidenceText(
			outcome("LIC-PRESENT", {
				submission: { codeUrl, playableUrl: "" },
				repo: read(repoFacts()),
				tree: noLicenseFile,
			}),
		);

	it("says that GitHub and GitLab detected none, because their answers name a license or none", () => {
		expect(nothing("https://github.com/o/r")).toContain(
			"none found (GitHub detected none and there is no LICENSE file)",
		);
		expect(nothing("https://gitlab.com/o/r")).toContain(
			"none found (GitLab detected none and there is no LICENSE file)",
		);
	});

	it("does not say Codeberg detected none: its answer has no license field to say it in", () => {
		expect(nothing("https://codeberg.org/o/r")).toContain(
			"none found (there is no LICENSE file)",
		);
	});
});

describe("LIC-PRESENT", () => {
	it("a license GitHub detected is met", () => {
		const result = outcome("LIC-PRESENT", {
			repo: read(repoFacts({ license: "MIT" })),
			tree: noLicenseFile,
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: "The repository has a license (MIT).",
		});
		expect(evidenceText(result)).toContain("License: MIT");
	});

	it("a license file that GitHub could not name is met, with a link to it", () => {
		const result = outcome("LIC-PRESENT", {
			repo: read(repoFacts()),
			tree: read(treeOf("README.md", "LICENSE.txt")),
		});
		expect(result).toMatchObject({
			kind: "met",
			summary: "The repository has a license file.",
			evidence: [
				{
					label: "License file",
					value: "LICENSE.txt",
					url: "https://github.com/o/r/blob/main/LICENSE.txt",
				},
			],
		});
	});

	it.each(["LICENSE", "LICENSE.md", "COPYING", "UNLICENSE", "licence.txt"])(
		"%s counts as a license file",
		(name) => {
			expect(
				outcome("LIC-PRESENT", {
					repo: read(repoFacts()),
					tree: read(treeOf(name)),
				}).kind,
			).toBe("met");
		},
	);

	it("no license and no license file is not met (a warning: it is recommended), and says it is not required", () => {
		const result = outcome("LIC-PRESENT", {
			repo: read(repoFacts()),
			tree: noLicenseFile,
		});
		expect(result.kind).toBe("notMet");
		expect(result).toMatchObject({
			summary: expect.stringContaining("not required"),
		});
	});

	describe("when the README links to a license file the repository does not have", () => {
		const withReadme = (markdown: string) =>
			outcome("LIC-PRESENT", {
				repo: read(repoFacts()),
				tree: noLicenseFile,
				readme: readmeOf(markdown),
			});

		it("says the link leads nowhere, and names the file", () => {
			const result = withReadme(
				"# T\n\nLicensed under the MIT License, see the [LICENSE](LICENSE) file.\n",
			);
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(
					"links to LICENSE: that link leads nowhere",
				),
			});
			expect(evidenceText(result)).toContain(
				"License file the README links to: LICENSE (the repository has no such file)",
			);
		});

		it("reads a path with ./ and a fragment as the same file", () => {
			const result = withReadme("See [the license](./LICENSE.md#top).\n");
			expect(evidenceText(result)).toContain(
				"License file the README links to: LICENSE.md",
			);
		});

		it("reads a link from the root, which GitHub shows as the repository root, as the same file", () => {
			const result = withReadme(
				"Available under the [CERN-OHL-P v2](/LICENSE) permissive license.\n",
			);
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(
					"links to LICENSE: that link leads nowhere",
				),
			});
		});

		it("does not take a badge's address or a link outside the repository for one", () => {
			const result = withReadme(
				"[![License](https://img.shields.io/badge/license-MIT-green.svg)](https://opensource.org/licenses/MIT)\n\n[GPL](https://www.gnu.org/licenses/gpl-3.0.html) and [files](docs/LICENSE).\n",
			);
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("The repository has no license."),
			});
			expect(evidenceText(result)).not.toContain("README links to");
		});

		it("is the plain message when the README could not be read", () => {
			const result = outcome("LIC-PRESENT", {
				repo: read(repoFacts()),
				tree: noLicenseFile,
				readme: failed(timeout),
			});
			expect(result).toMatchObject({
				summary: expect.stringContaining("The repository has no license."),
			});
		});

		it("is met, with no word about the link, when the file is there", () => {
			const result = outcome("LIC-PRESENT", {
				repo: read(repoFacts()),
				tree: read(treeOf("README.md", "LICENSE")),
				readme: readmeOf("[LICENSE](LICENSE)\n"),
			});
			expect(result.kind).toBe("met");
		});
	});

	it("reads the README", () => {
		expect(ruleById.get("LIC-PRESENT")?.needs).toContain("readme");
	});

	it("a license found is met even when the other fact could not be read", () => {
		expect(
			outcome("LIC-PRESENT", {
				repo: read(repoFacts({ license: "MIT" })),
				tree: failed(timeout),
			}).kind,
		).toBe("met");
		expect(
			outcome("LIC-PRESENT", {
				repo: failed(timeout),
				tree: read(treeOf("LICENSE")),
			}).kind,
		).toBe("met");
	});

	it("nothing found while a fact is unreadable is unavailable, not a missing license", () => {
		expect(
			outcome("LIC-PRESENT", { repo: failed(timeout), tree: noLicenseFile })
				.kind,
		).toBe("unavailable");
		expect(
			outcome("LIC-PRESENT", { repo: read(repoFacts()), tree: failed(timeout) })
				.kind,
		).toBe("unavailable");
	});

	it("a Code URL that is no repository link steps aside", () => {
		const invalid = failed<never>({ reason: "invalid-link", detail: "x" });
		expect(outcome("LIC-PRESENT", { repo: invalid, tree: invalid }).kind).toBe(
			"notApplicable",
		);
	});
});

describe("LIC-OPEN", () => {
	const withLicense = (license: string) => ({
		repo: read(repoFacts({ license })),
		tree: noLicenseFile,
	});

	it.each([
		"MIT",
		"Apache-2.0",
		"GPL-3.0",
		"BSD-3-Clause",
		"CC0-1.0",
		// What GitHub names a hardware project's license (a KiCad board under it is not "unknown").
		"CERN-OHL-S-2.0",
		"CERN-OHL-P-2.0",
	])("%s lets others view and modify: met", (id) => {
		expect(outcome("LIC-OPEN", withLicense(id))).toMatchObject({
			kind: "met",
			summary: `The license (${id}) lets others view and modify the code.`,
		});
	});

	it.each(["CC-BY-ND-4.0", "CC-BY-NC-ND-4.0"])(
		"%s forbids a changed version: not met",
		(id) => {
			expect(outcome("LIC-OPEN", withLicense(id)).kind).toBe("notMet");
		},
	);

	it.each(["CC-BY-NC-4.0", "PolyForm-Noncommercial-1.0.0"])(
		"%s forbids commercial use: borderline",
		(id) => {
			const result = outcome("LIC-OPEN", withLicense(id));
			expect(result.kind).toBe("borderline");
			expect(result).toMatchObject({
				summary: expect.stringContaining(
					"not open source by the usual definition",
				),
			});
		},
	);

	it("a license shipshape does not know is borderline, naming it", () => {
		const result = outcome("LIC-OPEN", withLicense("Made-Up-1.0"));
		expect(result.kind).toBe("borderline");
		expect(result).toMatchObject({
			summary: expect.stringContaining("Made-Up-1.0"),
		});
	});

	it("a license file that GitHub could not name is borderline, with a link to read it", () => {
		const result = outcome("LIC-OPEN", {
			repo: read(repoFacts()),
			tree: read(treeOf("LICENSE")),
		});
		expect(result.kind).toBe("borderline");
		expect(result).toMatchObject({
			evidence: [
				{ url: "https://github.com/o/r/blob/main/LICENSE", value: "LICENSE" },
			],
		});
	});

	describe("a license file GitHub could not name, read from its text", () => {
		const fromText = (text: string, truncated = false) =>
			outcome("LIC-OPEN", {
				repo: read(repoFacts()),
				tree: read(treeOf("LICENSE")),
				licenseText: read({ LICENSE: { ok: true, text, truncated } }),
			});

		it("a text that grants the right to use and change is met, with the words and the first lines", () => {
			const result = fromText(
				"Copyright (c) 2025 A. All rights reserved.\n\nPermission is hereby granted, free of charge, to use, copy and modify this code.",
			);
			expect(result.kind).toBe("met");
			expect(evidenceText(result)).toContain(
				'Words that decided it: "permission is hereby granted"',
			);
			expect(evidenceText(result)).toContain(
				"First lines of the file: Copyright (c) 2025 A. All rights reserved. / Permission is hereby granted",
			);
			expect(result).toMatchObject({
				evidence: [{ url: "https://github.com/o/r/blob/main/LICENSE" }, {}, {}],
			});
		});

		it.each([
			"Mozilla Public License Version 2.0\n==================================\n\n1. Definitions",
			"Eclipse Public License - v 2.0\n\n THE ACCOMPANYING PROGRAM IS PROVIDED UNDER THE TERMS",
			"Creative Commons Legal Code\n\nCC0 1.0 Universal\n\nCreative Commons Zero",
			"The person who associated a work with this deed has dedicated the work to the public domain by waiving all of his or her rights.",
		])("the standard text that opens with its own title is met: %s", (text) => {
			expect(fromText(text).kind).toBe("met");
		});

		it("a custom text that lets others modify the code is met", () => {
			expect(
				fromText("You are free to use, copy and modify this, just credit me.")
					.kind,
			).toBe("met");
		});

		it("all rights reserved and nothing else is not met: nobody may copy or change the code", () => {
			const result = fromText("Copyright (c) 2025 A. All rights reserved.");
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("reserves all rights"),
			});
		});

		it("a ban on changes is not met, naming the words", () => {
			const result = fromText("You can read the code. No derivatives.");
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("no derivatives"),
			});
		});

		it("a ban on commercial use is borderline", () => {
			expect(fromText("Do not use this for commercial purposes.").kind).toBe(
				"borderline",
			);
		});

		// What a hardware repository often holds: the one line the Creative Commons chooser gives.
		it("a Creative Commons notice for attribution-sharealike is met, with its words", () => {
			const result = fromText("This work is licensed under CC BY-SA 4.0");
			expect(result.kind).toBe("met");
			expect(evidenceText(result)).toContain(
				'Words that decided it: "cc by sa 4 0"',
			);
		});

		it("a Creative Commons notice with a non-commercial term is borderline and says so, not 'no plain sentence'", () => {
			const result = fromText(
				"This work is licensed under CC BY-NC-SA 4.0\nhttps://creativecommons.org/licenses/by-nc-sa/4.0",
			);
			expect(result).toMatchObject({
				kind: "borderline",
				summary: expect.stringContaining("forbids commercial use"),
			});
			expect(result.summary).not.toContain("no plain sentence");
		});

		it("a Creative Commons notice with a no-derivatives term is not met", () => {
			const result = fromText("This work is licensed under CC BY-ND 4.0");
			expect(result).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("does not let others change the code"),
			});
		});

		describe("on Codeberg, whose answer has no license field", () => {
			const onCodeberg = (text: string) =>
				outcome("LIC-OPEN", {
					submission: { codeUrl: "https://codeberg.org/o/r", playableUrl: "" },
					repo: read(repoFacts()),
					tree: read(treeOf("LICENSE")),
					licenseText: read({ LICENSE: { ok: true, text, truncated: false } }),
				});

			it("does not say Codeberg failed to recognise a license it never tried to name", () => {
				const open = onCodeberg(
					"Permission is hereby granted, free of charge.",
				);
				expect(open.kind).toBe("met");
				expect(open).toMatchObject({
					summary: expect.not.stringContaining("does not recognise"),
				});
				const unclear = onCodeberg("Made for fun.");
				expect(unclear).toMatchObject({
					kind: "borderline",
					summary: expect.stringContaining("Codeberg does not name licenses"),
				});
			});

			it("keeps what it said for GitHub, which does try", () => {
				expect(
					fromText("Permission is hereby granted, free of charge."),
				).toMatchObject({
					summary: expect.stringContaining(
						"GitHub does not recognise it as a standard license.",
					),
				});
				expect(fromText("Made for fun.")).toMatchObject({
					summary: expect.stringContaining(
						"GitHub could not tell which license it is",
					),
				});
			});
		});

		it("a text with no plain sentence is borderline and shows its first lines", () => {
			const result = fromText("Made for fun.\nPlease credit me.");
			expect(result.kind).toBe("borderline");
			expect(evidenceText(result)).toContain(
				"First lines of the file: Made for fun. / Please credit me.",
			);
			expect(evidenceText(result)).not.toContain("Words that decided it");
		});

		it("an empty file is borderline and says so", () => {
			const result = fromText("");
			expect(result.kind).toBe("borderline");
			expect(evidenceText(result)).toContain("the file is empty");
		});

		it("all rights reserved in a text cut short is borderline, not a failure", () => {
			expect(fromText("All rights reserved.", true).kind).toBe("borderline");
		});

		it("a text that could not be read keeps the old answer: borderline, with a link", () => {
			const result = outcome("LIC-OPEN", {
				repo: read(repoFacts()),
				tree: read(treeOf("LICENSE")),
				licenseText: read({
					LICENSE: { ok: false, why: { reason: "not-found" } },
				}),
			});
			expect(result.kind).toBe("borderline");
			expect(evidenceText(result)).not.toContain("First lines");
		});

		it("a license fact that was not gathered keeps the old answer", () => {
			expect(
				outcome("LIC-OPEN", {
					repo: read(repoFacts()),
					tree: read(treeOf("LICENSE")),
					licenseText: failed(timeout),
				}).kind,
			).toBe("borderline");
		});

		it("a license GitHub named is judged by its id and the text is not looked at", () => {
			expect(
				outcome("LIC-OPEN", {
					repo: read(repoFacts({ license: "MIT" })),
					tree: read(treeOf("LICENSE")),
					licenseText: read({
						LICENSE: {
							ok: true,
							text: "All rights reserved.",
							truncated: false,
						},
					}),
				}).kind,
			).toBe("met");
		});
	});

	it("no license at all is not applicable: the guidelines do not require one", () => {
		const result = outcome("LIC-OPEN", {
			repo: read(repoFacts()),
			tree: noLicenseFile,
		});
		expect(result).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("do not require one"),
		});
	});

	it("a license file named for its license (LICENSE-MIT) is the one to read", () => {
		const result = outcome("LIC-OPEN", {
			repo: read(repoFacts()),
			tree: read(treeOf("README.md", "LICENSE-MIT", "LICENSE-APACHE")),
		});
		expect(result).toMatchObject({
			kind: "borderline",
			evidence: [{ value: "LICENSE-MIT" }],
		});
	});

	it("source files with license in their name are not a license file", () => {
		const sourceFiles = read(
			treeOf("src/analyse/license.ts", "src/catalogue/licenses.json", "app.py"),
		);
		expect(
			outcome("LIC-OPEN", { repo: read(repoFacts()), tree: sourceFiles }).kind,
		).toBe("notApplicable");
		expect(
			outcome("LIC-PRESENT", { repo: read(repoFacts()), tree: sourceFiles })
				.kind,
		).toBe("notMet");
	});

	it("a license GitHub detected is judged even when the file list could not be read", () => {
		expect(
			outcome("LIC-OPEN", {
				repo: read(repoFacts({ license: "MIT" })),
				tree: failed(timeout),
			}).kind,
		).toBe("met");
	});

	it("an unreadable repository or file list is unavailable", () => {
		expect(
			outcome("LIC-OPEN", { repo: failed(timeout), tree: noLicenseFile }).kind,
		).toBe("unavailable");
		expect(
			outcome("LIC-OPEN", { repo: read(repoFacts()), tree: failed(timeout) })
				.kind,
		).toBe("unavailable");
	});
});

describe("LIC-CREDIT", () => {
	const quiet = {
		repo: read(repoFacts()),
		readme: readmeOf("# Tool\n\nA tool I wrote."),
		tree: noLicenseFile,
	};

	it("is not applicable when nothing shows an origin", () => {
		expect(outcome("LIC-CREDIT", quiet)).toMatchObject({
			kind: "notApplicable",
			summary: expect.stringContaining("nothing to credit"),
		});
	});

	it("asks about a fork, naming its parent", () => {
		const result = outcome("LIC-CREDIT", {
			...quiet,
			repo: read(repoFacts({ forkOf: "up/stream" })),
		});
		expect(result.kind).toBe("needsPerson");
		expect(evidenceText(result)).toContain("Fork parent: up/stream");
		expect(evidenceText(result)).toContain("Template origin: none");
	});

	it("asks about a project made from a template", () => {
		const result = outcome("LIC-CREDIT", {
			...quiet,
			repo: read(repoFacts({ templateOf: "o/starter" })),
		});
		expect(result.kind).toBe("needsPerson");
		expect(evidenceText(result)).toContain("Template origin: o/starter");
	});

	it("asks when the README says the work is based on something", () => {
		const result = outcome("LIC-CREDIT", {
			...quiet,
			readme: readmeOf(
				"# Tool\n\nThis tool is based on the great work of someone else.\n",
			),
		});
		expect(result.kind).toBe("needsPerson");
		expect(evidenceText(result)).toContain("README credits: The README says");
		expect(evidenceText(result)).toContain("based on");
	});

	it("shows a credits section and a NOTICE file when there are some", () => {
		const result = outcome("LIC-CREDIT", {
			repo: read(repoFacts({ forkOf: "up/stream" })),
			readme: readmeOf(
				"# Tool\n\nA tool.\n\n## Credits\n\nThanks to up/stream.\n",
			),
			tree: read(treeOf("NOTICE", "app.py")),
		});
		expect(evidenceText(result)).toContain('has a "Credits" section');
		expect(evidenceText(result)).toContain("A NOTICE file: NOTICE");
	});

	it("shows exactly the evidence the catalogue lists for its question", () => {
		const result = outcome("LIC-CREDIT", {
			...quiet,
			repo: read(repoFacts({ forkOf: "up/stream" })),
		});
		const wanted = ruleById.get("LIC-CREDIT")?.question?.evidence ?? [];
		const labels =
			"evidence" in result ? result.evidence.map((e) => e.label) : [];
		expect(labels).toEqual([...wanted]);
	});

	it("says the file list was not read when it could not be", () => {
		const result = outcome("LIC-CREDIT", {
			...quiet,
			repo: read(repoFacts({ forkOf: "up/stream" })),
			tree: failed(timeout),
		});
		expect(evidenceText(result)).toContain("A NOTICE file: not read");
	});

	it("with no origin found, a repository or README that could not be read is unavailable, but a missing README is not", () => {
		expect(
			outcome("LIC-CREDIT", { ...quiet, repo: failed(timeout) }).kind,
		).toBe("unavailable");
		expect(
			outcome("LIC-CREDIT", { ...quiet, readme: failed(timeout) }).kind,
		).toBe("unavailable");
		expect(
			outcome("LIC-CREDIT", {
				...quiet,
				readme: failed({ reason: "not-found" }),
			}).kind,
		).toBe("notApplicable");
	});

	it("an origin found is asked about even when the README could not be read", () => {
		expect(
			outcome("LIC-CREDIT", {
				...quiet,
				repo: read(repoFacts({ forkOf: "up/stream" })),
				readme: failed(timeout),
			}).kind,
		).toBe("needsPerson");
	});
});
