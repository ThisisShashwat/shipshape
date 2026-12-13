import { describe, expect, it } from "vitest";
import type { Facts } from "../model/facts.ts";
import type { ProjectType } from "../model/project-type.ts";
import { readmeHowtoChecks } from "./readme-howto.ts";
import { contextOf, read, readmeOf, repoFacts, treeOf } from "./test-facts.ts";

// A README that says nothing has to be installed, and shows how to start the project. Every README
// here is hand-made (synthetic), in the shape of a small tool that runs from its own files.

const typed = (...chosen: ProjectType[]): Facts["types"] => ({
	detected: chosen,
	chosen,
	overridden: true,
	signals: [],
	confidence: "high",
});

const setup = (markdown: string, types: ProjectType[] = ["cli"]) => {
	const check = readmeHowtoChecks["README-SETUP"];
	if (!check) throw new Error("no check README-SETUP");
	return check(
		contextOf({
			repo: read(repoFacts()),
			tree: read(treeOf("README.md", "pack.py")),
			readme: readmeOf(markdown),
			types: typed(...types),
		}),
	);
};

const packer = [
	"# Packer",
	"",
	"Pack a folder into one text file.",
	"",
	"## Run it",
	"",
	"No install. Python 3.8 or newer, standard library only.",
	"",
	"```",
	"python3 pack.py <folder> --budget 100k",
	"```",
	"",
	"## Requirements",
	"",
	"- Python 3.8 or newer.",
].join("\n");

describe("README-SETUP on a README that says nothing has to be installed", () => {
	it("is met when the README shows how to start the project: there is no set-up to show", () => {
		const result = setup(packer);
		expect(result).toMatchObject({
			kind: "met",
			summary: expect.stringContaining('("No install.")'),
			evidence: [
				expect.objectContaining({ label: "Set-up", value: "No install." }),
				expect.objectContaining({
					label: "Run commands",
					value: "python3 pack.py <folder> --budget 100k",
				}),
			],
		});
	});

	it("is not met by the statement alone: nothing shows how the project starts", () => {
		const result = setup(
			"# Packer\n\nPack a folder into one text file.\n\n## Requirements\n\nNo install needed.\n",
		);
		expect(result.kind).toBe("notMet");
	});

	it("does not take the way to try a project online for how to run it here", () => {
		const result = setup(
			[
				"# Dashboard",
				"",
				"A dashboard of bus routes.",
				"",
				"Try it online, no installation: https://example.com/app",
				"",
				"## Usage",
				"",
				"```",
				"streamlit run app.py",
				"```",
			].join("\n"),
			["cli"],
		);
		expect(result.kind).toBe("notMet");
	});

	it("does not take a zero-dependency claim for it", () => {
		const result = setup(
			"# Packer\n\nA zero-dependency tool.\n\n## Usage\n\n```\npython3 pack.py\n```\n",
		);
		expect(result.kind).toBe("notMet");
	});

	it("does not count the text a starter came with", () => {
		const result = setup(
			"# Packer\n\nNo install needed.\n\n## Usage\n\nnpm start\n",
			["web-app"],
		);
		expect(result.kind).not.toBe("met");
	});
});
