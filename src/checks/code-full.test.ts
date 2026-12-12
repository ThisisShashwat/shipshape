import { describe, expect, it } from "vitest";
import { ruleById } from "../catalogue/index.ts";
import type { Submodule } from "../model/github.ts";
import type { Outcome } from "../model/outcome.ts";
import { codeChecks } from "./code.ts";
import {
	contextOf,
	failed,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "./test-facts.ts";

// All facts here are hand-made (synthetic).
const base = {
	repo: read(repoFacts()),
	tree: read(treeOf("README.md", "app.py", "util.py", "style.css")),
	languages: read({ Python: 900, CSS: 100 }),
	readme: readmeOf("# Tool\n\nA tool."),
	submodules: read<Submodule[]>([]),
};

function outcome(overrides: Parameters<typeof contextOf>[0] = {}): Outcome {
	const check = codeChecks["CODE-FULL"];
	if (!check) throw new Error("no check CODE-FULL");
	return check(contextOf({ ...base, ...overrides }));
}

const evidenceOf = (o: Outcome, label: string) =>
	"evidence" in o
		? (o.evidence.find((e) => e.label === label)?.value ?? "")
		: "";

const submodulesLabel = "Submodules and whether each is public";

describe("CODE-FULL", () => {
	it("asks a person, and counts the source files and the submodules", () => {
		const result = outcome();
		expect(result.kind).toBe("needsPerson");
		expect(result).toMatchObject({
			summary: expect.stringContaining(
				"3 source files and 0 git submodules. Is all of the project's code",
			),
		});
	});

	it("shows exactly the evidence the catalogue lists for its question", () => {
		const wanted = ruleById.get("CODE-FULL")?.question?.evidence ?? [];
		const result = outcome();
		const labels =
			"evidence" in result ? result.evidence.map((e) => e.label) : [];
		expect(labels).toEqual([...wanted]);
	});

	it("shows source files by language, and by size", () => {
		expect(evidenceOf(outcome(), "Source files by language")).toBe(
			"Python 2, CSS 1 (by size: Python 90%, CSS 10%)",
		);
	});

	it("says so when no source file is found, and when the file list was cut", () => {
		const none = outcome({
			tree: read(treeOf("README.md")),
			languages: read({}),
		});
		expect(evidenceOf(none, "Source files by language")).toBe("none found");
		const cut = outcome({ tree: read({ ...treeOf("a.py"), truncated: true }) });
		expect(evidenceOf(cut, "Source files by language")).toContain("cut");
	});

	it("says one source file and one git submodule in the singular", () => {
		const result = outcome({
			tree: read(treeOf("a.py")),
			submodules: read<Submodule[]>([
				{ path: "lib/x", url: "https://x.org/x" },
			]),
		});
		expect(result).toMatchObject({
			summary: expect.stringContaining("1 source file and 1 git submodule."),
		});
	});

	describe("submodules", () => {
		const submodule = (more: Partial<Submodule> = {}): Submodule => ({
			path: "lib/a",
			url: "https://github.com/p/a.git",
			repo: read(repoFacts({ fullName: "p/a", owner: "p", name: "a" })),
			...more,
		});
		const withSubmodules = (...list: Submodule[]) =>
			outcome({ submodules: read(list) });

		it("a public submodule is listed as public and the question is still asked", () => {
			const result = withSubmodules(submodule());
			expect(result.kind).toBe("needsPerson");
			expect(evidenceOf(result, submodulesLabel)).toBe(
				"lib/a (https://github.com/p/a.git): public",
			);
		});

		it("a private or missing submodule is not met, by the data alone", () => {
			const result = withSubmodules(
				submodule({ repo: failed({ reason: "not-found" }) }),
			);
			expect(result.kind).toBe("notMet");
			expect(result).toMatchObject({
				summary: expect.stringContaining("private or does not exist"),
			});
			expect(evidenceOf(result, submodulesLabel)).toContain("lib/a");
		});

		it("a refused submodule, a private one and a disabled one are not met", () => {
			expect(
				withSubmodules(submodule({ repo: failed({ reason: "forbidden" }) }))
					.kind,
			).toBe("notMet");
			expect(
				withSubmodules(submodule({ repo: read(repoFacts({ private: true })) }))
					.kind,
			).toBe("notMet");
			expect(
				withSubmodules(submodule({ repo: read(repoFacts({ disabled: true })) }))
					.kind,
			).toBe("notMet");
		});

		it("a submodule with no address in .gitmodules is not met", () => {
			const result = withSubmodules({ path: "lib/a" });
			expect(result.kind).toBe("notMet");
			expect(result).toMatchObject({
				summary: expect.stringContaining("not in .gitmodules"),
			});
		});

		it("names how many more are broken", () => {
			const result = withSubmodules(
				{ path: "lib/a" },
				{ path: "lib/b" },
				{ path: "lib/c" },
			);
			expect(result).toMatchObject({
				summary: expect.stringContaining("(and 2 more)"),
			});
		});

		it("a submodule that could not be checked is still asked about, saying why", () => {
			const result = withSubmodules(
				submodule({ repo: failed({ reason: "timeout" }) }),
			);
			expect(result.kind).toBe("needsPerson");
			expect(evidenceOf(result, submodulesLabel)).toContain(
				"could not be checked, the request took too long",
			);
		});

		it("a submodule that was not looked up is listed as not checked", () => {
			const result = withSubmodules(
				submodule({ url: "https://gitlab.com/p/a.git", repo: undefined }),
			);
			expect(result.kind).toBe("needsPerson");
			expect(evidenceOf(result, submodulesLabel)).toContain("not checked");
		});

		it("submodules that could not be read at all are said so, and the question is still asked", () => {
			const result = outcome({ submodules: failed({ reason: "timeout" }) });
			expect(result.kind).toBe("needsPerson");
			expect(evidenceOf(result, submodulesLabel)).toContain(
				"could not be read: the request took too long",
			);
		});
	});

	describe("links in the README", () => {
		const label = "Links to other repositories in the README";
		const withReadme = (markdown: string) =>
			outcome({ readme: readmeOf(markdown) });

		it("lists repositories other than this one, once each", () => {
			const result = withReadme(
				"# T\n\nThe backend is [here](https://github.com/p/backend) and [again](https://github.com/p/backend/tree/main). Source: [this](https://github.com/o/r).\n",
			);
			expect(evidenceOf(result, label)).toBe("p/backend");
		});

		it("ignores links that are not repositories", () => {
			const result = withReadme(
				"# T\n\nSee [the site](https://example.com) and [a profile](https://github.com/octocat).\n",
			);
			expect(evidenceOf(result, label)).toBe("none");
		});

		it("shows the first few and counts the rest", () => {
			const links = [1, 2, 3, 4, 5, 6, 7]
				.map((i) => `[r${i}](https://github.com/p/r${i})`)
				.join(" ");
			expect(evidenceOf(withReadme(`# T\n\n${links}\n`), label)).toBe(
				"p/r1, p/r2, p/r3, p/r4, p/r5 and 2 more",
			);
		});

		it("says when the README could not be read, and still asks", () => {
			const result = outcome({ readme: failed({ reason: "timeout" }) });
			expect(result.kind).toBe("needsPerson");
			expect(evidenceOf(result, label)).toBe("the README could not be read");
		});
	});

	it("an unreadable repository or file list is unavailable, and an invalid link steps aside", () => {
		expect(outcome({ repo: failed({ reason: "timeout" }) }).kind).toBe(
			"unavailable",
		);
		expect(outcome({ tree: failed({ reason: "timeout" }) }).kind).toBe(
			"unavailable",
		);
		expect(
			outcome({ repo: failed({ reason: "invalid-link", detail: "x" }) }).kind,
		).toBe("notApplicable");
	});
});
