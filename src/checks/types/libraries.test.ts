// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import { ruleById } from "../../catalogue/index.ts";
import type { Facts } from "../../model/facts.ts";
import type { FileTexts } from "../../model/github.ts";
import type { Outcome } from "../../model/outcome.ts";
import { runCheck } from "../playable-facts.ts";
import { failed, read, readmeOf, repoFacts, treeOf } from "../test-facts.ts";
import { libraryChecks } from "./libraries.ts";

const run = (more: Partial<Facts>): Outcome =>
	runCheck(
		libraryChecks,
		"LIB-DOCS",
		"https://www.npmjs.com/package/tool",
		["library"],
		{
			repo: read(repoFacts()),
			tree: read(treeOf("src/index.ts", "README.md")),
			...more,
		},
	);

const entry = (text: string, path = "src/index.ts"): Pick<Facts, "entry"> => {
	const files: FileTexts = { [path]: { ok: true, text, truncated: false } };
	return { entry: read(files) };
};

const source = [
	"export function parse() {}",
	"export function format() {}",
	"export class Client {}",
].join("\n");

const labels = ruleById.get("LIB-DOCS")?.question?.evidence ?? [];

describe("LIB-DOCS", () => {
	it("asks, with the three pieces of evidence of its question in order", () => {
		const outcome = run({
			...entry(source),
			readme: readmeOf("# Tool\n\n## Usage\n\n```js\nparse('x');\n```\n"),
		});
		expect(outcome.kind).toBe("needsPerson");
		expect(
			"evidence" in outcome && outcome.evidence.map((e) => e.label),
		).toEqual(labels);
	});

	it("says when every exported name appears in the README", () => {
		expect(
			run({
				...entry(source),
				readme: readmeOf(
					"# Tool\n\n`parse`, `format` and `Client` do it all.\n",
				),
			}),
		).toMatchObject({
			summary: expect.stringContaining("3 of 3 exported names"),
			evidence: [
				{ value: "3 names in src/index.ts: all appear in the README" },
				{},
				{},
			],
		});
	});

	it("lists the names the README leaves out", () => {
		expect(
			run({
				...entry(source),
				readme: readmeOf("# Tool\n\nCall `parse` first.\n"),
			}),
		).toMatchObject({
			summary: expect.stringContaining("1 of 3 exported names"),
			evidence: [
				{
					value:
						"3 names in src/index.ts: 1 appear in the README; not in the README: format; Client",
				},
				{},
				{},
			],
		});
	});

	it("shows the usage heading and the code blocks, and a docs folder and docs link", () => {
		const outcome = run({
			...entry(source),
			tree: read(treeOf("src/index.ts", "docs/guide.md", "docs/api.md")),
			readme: readmeOf(
				"# Tool\n\n## Usage\n\n```js\nparse();\n```\n\n```js\nformat();\n```\n\nSee [the docs](https://tool.readthedocs.io/en/latest/) and [docs.rs](https://docs.rs/tool).\n",
			),
		});
		expect(outcome).toMatchObject({
			evidence: [
				{},
				{ value: '2 code blocks, a heading "Usage"' },
				{
					value:
						"the folder docs/; the link https://tool.readthedocs.io/en/latest/; the link https://docs.rs/tool",
				},
			],
		});
	});

	it("says there is no usage example and no docs when there are none", () => {
		expect(
			run({ ...entry(source), readme: readmeOf("# Tool\n\nA library.\n") }),
		).toMatchObject({
			evidence: [{}, { value: "no code blocks" }, { value: "none" }],
		});
	});

	it("says when no exported name could be read, and why", () => {
		const readme = readmeOf("# Tool\n\nA library.\n");
		expect(run({ ...entry("export default {};\n"), readme })).toMatchObject({
			summary: expect.stringContaining("No exported names could be read"),
			evidence: [
				{
					value: expect.stringContaining(
						"none found (src/index.ts declares no names",
					),
				},
				{},
				{},
			],
		});
		expect(run({ entry: read({}), readme })).toMatchObject({
			evidence: [{ value: "none found (no entry file was found)" }, {}, {}],
		});
		expect(
			run({ entry: failed({ reason: "rate-limited" }), readme }),
		).toMatchObject({
			evidence: [
				{ value: expect.stringContaining("the entry files could not be read") },
				{},
				{},
			],
		});
	});

	it("reads names from a Python package and a Rust crate too", () => {
		const readme = readmeOf("# Tool\n\n`run` is the way in.\n");
		expect(
			run({
				...entry('__all__ = ["run", "stop"]\n', "tool/__init__.py"),
				readme,
			}),
		).toMatchObject({
			summary: expect.stringContaining("1 of 2 exported names"),
		});
		expect(
			run({
				...entry("pub fn run() {}\npub struct Widget;\n", "src/lib.rs"),
				readme,
			}),
		).toMatchObject({
			summary: expect.stringContaining("1 of 2 exported names"),
		});
	});

	describe("with the docs folder read", () => {
		const docs = (files: Record<string, string>): Pick<Facts, "docs"> => ({
			docs: read(
				Object.fromEntries(
					Object.entries(files).map(
						([path, text]): [string, FileTexts[string]] => [
							path,
							{ ok: true, text, truncated: false },
						],
					),
				),
			),
		});
		const thin = readmeOf("# Tool\n\nCall `parse` first.\n");

		it("counts a name documented only in a docs file, and says where it looked", () => {
			expect(
				run({
					...entry(source),
					readme: thin,
					...docs({
						"docs/api.md": "## format\n\nFormats a value.\n\n## Client\n",
					}),
				}),
			).toMatchObject({
				summary: expect.stringContaining(
					"3 of 3 exported names appear in the README or the docs files",
				),
				evidence: [
					{
						value:
							"3 names in src/index.ts: all appear in the README or the docs files",
					},
					{},
					{},
				],
			});
		});

		it("still lists the names that neither the README nor the docs files have", () => {
			expect(
				run({
					...entry(source),
					readme: thin,
					...docs({ "docs/api.md": "## format\n" }),
				}),
			).toMatchObject({
				evidence: [
					{
						value:
							"3 names in src/index.ts: 2 appear in the README or the docs files; not in the README or the docs files: Client",
					},
					{},
					{},
				],
			});
		});

		it("names the docs files that were read in the docs row", () => {
			const outcome = run({
				...entry(source),
				tree: read(treeOf("src/index.ts", "docs/api.md", "docs/usage.md")),
				readme: thin,
				...docs({ "docs/api.md": "format", "docs/usage.md": "Client" }),
			});
			expect(outcome).toMatchObject({
				evidence: [
					{},
					{},
					{ value: "the folder docs/ (read: docs/api.md; docs/usage.md)" },
				],
			});
		});

		it("says so when the docs files could not be read, and judges by the README alone", () => {
			const outcome = run({
				...entry(source),
				tree: read(treeOf("src/index.ts", "docs/api.md")),
				readme: thin,
				docs: failed({ reason: "rate-limited" }),
			});
			expect(outcome).toMatchObject({
				summary: expect.stringContaining(
					"1 of 3 exported names appear in the README.",
				),
				evidence: [
					{},
					{},
					{
						value: expect.stringContaining(
							"the folder docs/ (the docs files could not be read",
						),
					},
				],
			});
		});

		it("is the same as before when the docs folder holds no file that was read", () => {
			const outcome = run({
				...entry(source),
				readme: thin,
				...docs({}),
			});
			expect(outcome).toMatchObject({
				summary: expect.stringContaining(
					"1 of 3 exported names appear in the README.",
				),
				evidence: [{}, {}, { value: "none" }],
			});
		});

		it("does not read a docs file that failed to load", () => {
			const outcome = run({
				...entry(source),
				readme: thin,
				docs: read({
					"docs/api.md": { ok: false, why: { reason: "not-found" } },
				}),
			});
			expect(outcome).toMatchObject({
				summary: expect.stringContaining(
					"1 of 3 exported names appear in the README.",
				),
			});
		});
	});

	it("reads the docs folder", () => {
		expect(ruleById.get("LIB-DOCS")?.needs).toContain("docs");
	});

	it("steps aside for a missing README and is unavailable for one that could not be read", () => {
		expect(
			run({ ...entry(source), readme: failed({ reason: "not-found" }) }).kind,
		).toBe("notApplicable");
		expect(
			run({ ...entry(source), readme: failed({ reason: "timeout" }) }).kind,
		).toBe("unavailable");
	});
});
