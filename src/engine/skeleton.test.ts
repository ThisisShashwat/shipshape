// Synthetic: the facts and the results are made by hand. The recorded repositories are in skeleton-fixtures.test.ts.
import { describe, expect, it } from "vitest";
import { bomInReadme } from "../analyse/bom.ts";
import {
	factsOf,
	fullSubmission,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "../checks/test-facts.ts";
import type { Facts } from "../model/facts.ts";
import type { FileTexts } from "../model/github.ts";
import type { Result, Status } from "../model/outcome.ts";
import { run } from "./run.ts";
import { readmeSkeleton, readmeSkeletonWanted } from "./skeleton.ts";

const result = (ruleId: string, status: Status): Result => ({
	ruleId,
	status,
	summary: "x",
	evidence: [{ label: "x", value: "y" }],
});

const file = (text: string): FileTexts[string] => ({
	ok: true,
	text,
	truncated: false,
});

const nodeManifest = (
	scripts: Record<string, string> = { start: "node app.js" },
) =>
	JSON.stringify({ scripts, dependencies: { express: "^4", dotenv: "^16" } });

function project(more: Partial<Facts> = {}): Facts {
	return factsOf({
		repo: read(repoFacts({ name: "tuner" })),
		files: read({ "package.json": file(nodeManifest()) }),
		languages: read({ JavaScript: 9000, HTML: 800, CSS: 300, Shell: 40 }),
		...more,
	});
}

describe("readmeSkeleton", () => {
	it("is nothing when no README rule failed or warned", async () => {
		expect(
			await readmeSkeleton(project(), [
				result("README-WHAT", "pass"),
				result("README-SETUP", "review"),
				result("README-RUN", "na"),
				result("CODE-PUBLIC", "fail"),
			]),
		).toBeUndefined();
		expect(await readmeSkeleton(project(), [])).toBeUndefined();
	});

	it("asks only for the parts the failed rules name, in the order of a README", async () => {
		const skeleton = await readmeSkeleton(project(), [
			result("README-RUN", "fail"),
			result("README-WHAT", "warn"),
		]);
		expect(skeleton).toContain("# tuner");
		expect(skeleton).toContain("## Run");
		expect(skeleton).not.toContain("## Setup");
		expect(skeleton).not.toContain("## Built with");
		expect(skeleton?.indexOf("# tuner")).toBeLessThan(
			skeleton?.indexOf("## Run") ?? 0,
		);
	});

	it.each(["README-PRESENT", "README-NOT-TEMPLATE"])(
		"gives every part for %s",
		async (id) => {
			const skeleton =
				(await readmeSkeleton(project(), [result(id, "fail")])) ?? "";
			for (const part of [
				"# tuner",
				"![Screenshot of tuner]",
				"Try it: ",
				"## Built with",
				"## Setup",
				"## Run",
			]) {
				expect(skeleton, part).toContain(part);
			}
		},
	);

	it("adds a table for the bill of materials only when a hardware rule asks for it, never for a whole README", async () => {
		const whole = await readmeSkeleton(project(), [
			result("README-PRESENT", "fail"),
		]);
		expect(whole).not.toContain("Bill of materials");
		for (const id of ["HW-BOM", "HW-BOM-SPECIFIC", "HW-BOM-DETAILS"]) {
			const skeleton =
				(await readmeSkeleton(project(), [result(id, "fail")])) ?? "";
			expect(skeleton, id).toContain(
				"## Bill of materials\n\n| Part | Quantity | Price | Link |\n| --- | --- | --- | --- |\n",
			);
			expect(skeleton, id).not.toContain("## Setup");
		}
	});

	it("gives a table that reads as a bill of materials with a quantity, a price and a link once it is filled in", async () => {
		const skeleton =
			(await readmeSkeleton(project(), [result("HW-BOM", "fail")])) ?? "";
		const filled = skeleton
			.replace(/<!--[\s\S]*?-->\n?/g, "")
			.replace("[the exact part: brand and model]", "Seeed Studio XIAO RP2040")
			.replace("[how many]", "1")
			.replace("[the price of one]", "$5.40")
			.replace("[where to buy it]", "https://example.com/xiao");
		const bom = bomInReadme(filled)?.bom;
		expect(bom?.entries).toHaveLength(1);
		expect(bom?.nameColumn).toBe(true);
		expect(bom?.details).toEqual({ quantity: true, price: true, link: true });
	});

	it("starts with a comment that says what to do, and never invents what the project does", async () => {
		const skeleton = await readmeSkeleton(project(), [
			result("README-WHAT", "fail"),
		]);
		expect(skeleton?.startsWith("<!-- A starting point from shipshape")).toBe(
			true,
		);
		expect(skeleton).toContain(
			"[One or two sentences: what tuner is and what it is for]",
		);
	});

	it("takes the commands from the manifest, and says where they came from", async () => {
		const skeleton =
			(await readmeSkeleton(project(), [
				result("README-SETUP", "fail"),
				result("README-RUN", "fail"),
			])) ?? "";
		expect(skeleton).toContain("```sh\nnpm install\n```");
		expect(skeleton).toContain("```sh\nnpm start\n```");
		expect(
			skeleton.match(/<!-- from package.json: check that this is right -->/g),
		).toHaveLength(2);
	});

	it("falls back to npm run dev, and to a placeholder when no script starts the project", async () => {
		const dev = await readmeSkeleton(
			project({
				files: read({ "package.json": file(nodeManifest({ dev: "vite" })) }),
			}),
			[result("README-RUN", "fail")],
		);
		expect(dev).toContain("```sh\nnpm run dev\n```");
		const none = await readmeSkeleton(
			project({
				files: read({ "package.json": file(nodeManifest({ test: "jest" })) }),
			}),
			[result("README-RUN", "fail")],
		);
		expect(none).toContain("```sh\n[the command that starts the project]\n```");
	});

	it.each<[string, string, string | undefined]>([
		["requirements.txt", "pip install -r requirements.txt", undefined],
		["Cargo.toml", "cargo build", "cargo run"],
		["go.mod", "go build", "go run ."],
		["Gemfile", "bundle install", undefined],
	])("reads the commands of a %s", async (name, setup, running) => {
		const skeleton =
			(await readmeSkeleton(project({ files: read({ [name]: file("x") }) }), [
				result("README-SETUP", "fail"),
				result("README-RUN", "fail"),
			])) ?? "";
		expect(skeleton).toContain(`\`\`\`sh\n${setup}\n\`\`\``);
		expect(skeleton).toContain(
			`\`\`\`sh\n${running ?? "[the command that starts the project]"}\n\`\`\``,
		);
	});

	it("leaves a placeholder for each command when no manifest was read", async () => {
		const skeleton =
			(await readmeSkeleton(project({ files: undefined }), [
				result("README-SETUP", "fail"),
				result("README-RUN", "fail"),
			])) ?? "";
		expect(skeleton).toContain(
			"[the command that installs what the project needs]",
		);
		expect(skeleton).toContain("[the command that starts the project]");
		expect(skeleton).not.toContain("<!-- from");
	});

	it("lists the three biggest languages and the declared packages, and nothing it does not know", async () => {
		const skeleton =
			(await readmeSkeleton(project(), [result("README-TECH", "warn")])) ?? "";
		expect(skeleton).toContain(
			"- JavaScript\n- HTML\n- CSS\n- Packages: express, dotenv",
		);
		expect(skeleton).not.toContain("Shell");
		const unknown = await readmeSkeleton(
			project({ languages: undefined, files: undefined }),
			[result("README-TECH", "warn")],
		);
		expect(unknown).toContain(
			"- [the languages and packages the project is made with]",
		);
	});

	it("uses the Playable URL as given, and a placeholder for none", async () => {
		const given = await readmeSkeleton(
			project({
				submission: {
					...fullSubmission,
					playableUrl: " https://o.github.io/tuner/ ",
				},
			}),
			[result("README-DEMO-LINK", "fail")],
		);
		expect(given).toContain("Try it: https://o.github.io/tuner/\n");
		const none = await readmeSkeleton(
			project({ submission: { ...fullSubmission, playableUrl: "" } }),
			[result("README-DEMO-LINK", "fail")],
		);
		expect(none).toContain("Try it: [the link where someone can try it]");
	});

	it("names a project whose repository was not read 'your project'", async () => {
		const skeleton = await readmeSkeleton(project({ repo: undefined }), [
			result("README-WHAT", "fail"),
		]);
		expect(skeleton).toContain("# your project");
	});
});

describe("readmeSkeletonWanted", () => {
	const cases: [string, Result[], boolean][] = [
		["nothing was checked", [], false],
		[
			"the README rules passed or wait for a person",
			[result("README-WHAT", "pass"), result("README-SETUP", "review")],
			false,
		],
		[
			"a rule that is not about the README failed",
			[result("CODE-PUBLIC", "fail")],
			false,
		],
		["a README rule failed", [result("README-RUN", "fail")], true],
		["a README rule warned", [result("README-TECH", "warn")], true],
		[
			"a rule about the bill of materials failed",
			[result("HW-BOM", "fail")],
			true,
		],
		["there is no README", [result("README-PRESENT", "fail")], true],
	];

	it.each(cases)(
		"is decided without the writer when %s",
		async (_name, results, wanted) => {
			expect(readmeSkeletonWanted(results)).toBe(wanted);
			// It agrees with the writer: a README is made exactly when one is wanted.
			expect((await readmeSkeleton(project(), results)) !== undefined).toBe(
				wanted,
			);
		},
	);
});

describe("a skeleton with its placeholders filled in passes the README rules it answers", () => {
	const filler =
		"This sentence tells a stranger what the tuner is, who it is for and why it exists.";
	const fill = (skeleton: string) =>
		skeleton
			.replace(/<!--[\s\S]*?-->\n?/g, "")
			.replace(/!\[[^\]]*\]\([^)]*\)\n?/g, "")
			.replace(/\[[^\]\n]+\]/g, filler);

	it("what it is, the technology, the set-up and the run commands, and the demo link", async () => {
		const facts = project({
			submission: {
				...fullSubmission,
				playableUrl: "https://o.github.io/tuner/",
			},
			tree: read(treeOf("package.json", "app.js")),
			types: {
				detected: ["cli"],
				chosen: ["cli"],
				overridden: false,
				signals: [],
				confidence: "high",
			},
		});
		const failing = [
			"README-WHAT",
			"README-TECH",
			"README-SETUP",
			"README-RUN",
			"README-DEMO-LINK",
		];
		const skeleton = await readmeSkeleton(
			facts,
			failing.map((id) => result(id, "fail")),
		);
		expect(skeleton).toBeDefined();
		const text = fill(skeleton ?? "");
		const after = run({ ...facts, readme: readmeOf(text) });
		const statuses = Object.fromEntries(
			after.results.map((r) => [r.ruleId, r.status]),
		);
		for (const id of failing) expect(statuses[id], id).toBe("pass");
	});
});
