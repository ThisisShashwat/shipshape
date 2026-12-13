import { describe, expect, it } from "vitest";
import { reproducibilityChecks } from "./reproducibility.ts";
import { contextOf, read, readmeOf, repoFacts, treeOf } from "./test-facts.ts";

// REPRO-DEPS on a project whose README says it has no packages to get. Every README and file list
// here is hand-made (synthetic), in the shape of a small tool that runs on the standard library.

function deps(markdown: string, ...paths: string[]) {
	const check = reproducibilityChecks["REPRO-DEPS"];
	if (!check) throw new Error("no check REPRO-DEPS");
	return check(
		contextOf({
			repo: read(repoFacts()),
			readme: readmeOf(markdown),
			tree: read(treeOf("README.md", ...paths)),
		}),
	);
}

describe("REPRO-DEPS and a README that says there are no packages", () => {
	it.each([
		"No install. Python 3.8 or newer, standard library only.",
		"No third party packages. Standard library only.",
		"Zero dependencies.",
		"A zero-dependency tool.",
		"It has no external dependencies.",
		"A dependency-free script.",
		"Uses only the Python standard library.",
	])("is met by %j: there is nothing to list", (sentence) => {
		const result = deps(`# T\n\nA tool.\n\n${sentence}\n`, "tool.py");
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("has no packages to get"),
			evidence: expect.arrayContaining([
				expect.objectContaining({ label: "The README says" }),
			]),
		});
	});

	it("is still not met when the README says nothing of the kind", () => {
		expect(deps("# T\n\nA tool with packages.\n", "tool.py").kind).toBe(
			"notMet",
		);
	});

	it("is still not met for a language whose file is how the project is built: Cargo.toml is not a list of packages", () => {
		expect(
			deps("# T\n\nA tool with no dependencies.\n", "src/main.rs").kind,
		).toBe("notMet");
		expect(deps("# T\n\nZero dependencies.\n", "main.go").kind).toBe("notMet");
	});

	it("needs the claim for every language that lacks a file", () => {
		expect(
			deps("# T\n\nZero dependencies.\n", "tool.py", "src/main.rs").kind,
		).toBe("notMet");
	});

	it("does not change a project that declares its dependencies", () => {
		expect(
			deps("# T\n\nZero dependencies.\n", "tool.py", "requirements.txt"),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("The dependencies are declared"),
		});
	});
});
