// `npm test` runs scripts/check-bundle-size.ts on the built web app, so a file over its budget
// fails the suite. This test runs the same script on small synthetic builds (random bytes do not
// compress, so a file's gzipped size is about its own size) and shows that it fails when it should
// and passes when it should.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { checkGroups } from "./checks/types/index.ts";

const root = fileURLToPath(new URL("../", import.meta.url));
const script = join(root, "scripts", "check-bundle-size.ts");

/** A build folder holding the named files (each of that many bytes) and a budget file, in `.tmp`. */
async function build(
	name: string,
	files: Record<string, number>,
	budgets: Record<string, number>,
): Promise<{ dist: string; budgetFile: string }> {
	const dist = join(root, ".tmp", "bundle-size", name);
	await mkdir(join(dist, "assets"), { recursive: true });
	for (const [file, bytes] of Object.entries(files)) {
		await writeFile(join(dist, "assets", file), randomBytes(bytes));
	}
	const budgetFile = join(dist, "budgets.json");
	await writeFile(budgetFile, JSON.stringify({ budgets }));
	return { dist, budgetFile };
}

function run(dist: string, budgetFile: string) {
	const result = spawnSync(process.execPath, [script, dist, budgetFile], {
		encoding: "utf8",
	});
	return { code: result.status, out: result.stdout, err: result.stderr };
}

describe("the bundle size gate", () => {
	it("passes when every file is within its budget, and says how much room it has", async () => {
		const { dist, budgetFile } = await build(
			"within",
			{ "index-AAAAAAAA.js": 500, "engine-modules-Cy8Qb-9p.js": 1500 },
			{ index: 1, "engine-modules": 2 },
		);
		const result = run(dist, budgetFile);
		expect(result.code).toBe(0);
		expect(result.out).toContain("index-AAAAAAAA.js");
		expect(result.out).toMatch(
			/engine-modules-Cy8Qb-9p\.js: \d\.\d\d kB gzipped of 2 kB/,
		);
	});

	it("fails on a file over its budget, naming the file, its size and its budget", async () => {
		const { dist, budgetFile } = await build(
			"over",
			{ "index-AAAAAAAA.js": 500, "engine-modules-Cy8Qb-9p.js": 2500 },
			{ index: 1, "engine-modules": 2 },
		);
		const result = run(dist, budgetFile);
		expect(result.code).toBe(1);
		expect(result.err).toMatch(
			/engine-modules-Cy8Qb-9p\.js is 2\.\d\d kB gzipped, over its budget of 2 kB/,
		);
		expect(result.err).not.toContain("index-AAAAAAAA.js");
	});

	it("reports every file that is over, not only the first", async () => {
		const { dist, budgetFile } = await build(
			"both-over",
			{ "index-AAAAAAAA.js": 2000, "engine-modules-Cy8Qb-9p.js": 2500 },
			{ index: 1, "engine-modules": 2 },
		);
		const result = run(dist, budgetFile);
		expect(result.code).toBe(1);
		expect(result.err).toContain("index-AAAAAAAA.js is");
		expect(result.err).toContain("engine-modules-Cy8Qb-9p.js is");
	});

	it("fails on a JavaScript file that has no budget, so a new chunk is given one on purpose", async () => {
		const { dist, budgetFile } = await build(
			"unbudgeted",
			{ "index-AAAAAAAA.js": 500, "charts-DDDDDDDD.js": 100 },
			{ index: 1 },
		);
		const result = run(dist, budgetFile);
		expect(result.code).toBe(1);
		expect(result.err).toContain("charts-DDDDDDDD.js");
		expect(result.err).toContain("has no budget");
	});

	it("ignores files that are not JavaScript", async () => {
		const { dist, budgetFile } = await build(
			"css",
			{ "index-AAAAAAAA.js": 500, "index-BBBBBBBB.css": 50_000 },
			{ index: 1 },
		);
		expect(run(dist, budgetFile).code).toBe(0);
	});

	it("fails when the build holds no JavaScript at all, rather than passing on nothing", async () => {
		const { dist, budgetFile } = await build("empty", {}, { index: 1 });
		const result = run(dist, budgetFile);
		expect(result.code).not.toBe(0);
		expect(result.err).toContain("run npm run build first");
	});
});

describe("the budgets of the project", () => {
	it("are the ones docs/architecture.md states: 48.5 kB for the first file, 120 kB for the engine, 9 kB for the program rules, a few for each file of checks and for each page", async () => {
		const budgets = JSON.parse(
			await readFile(join(root, "bundle-budget.json"), "utf8"),
		).budgets;
		expect(budgets).toEqual({
			index: 48.5,
			"engine-modules": 120,
			image: 9,
			"program-modules": 9,
			program: 4.5,
			"group-hardware": 18,
			"group-platforms": 9,
			"group-apps": 8,
			"group-packages": 5,
			"host-clients": 6,
			itch: 1,
			"standing-read": 2.5,
			"standing-more": 1.6,
			registry: 3,
			builds: 2,
			"skeleton-text": 1.5,
			"probe-text": 1,
			toml: 5,
			queue: 4,
			"queue-store": 3.2,
			"d3-dsv": 1.5,
			estimate: 7,
			rules: 2.2,
			settings: 2,
			"since-checks": 1,
			"gather-entry": 2,
			"gather-hardware": 1,
			"gather-pages": 0.5,
			pages: 1,
			base64: 1,
			"source-text": 0.2,
			"pack-store": 1,
			validate: 3,
			packs: 6,
		});
		const architecture = await readFile(
			join(root, "docs", "architecture.md"),
			"utf8",
		);
		expect(architecture).toContain("bundle-budget.json");
		expect(architecture).toContain("**48.5 kB gzipped for the first file**");
		expect(architecture).toContain("120 kB for the engine file");
		expect(architecture).toContain("9 kB for the file of the program rules");
		expect(architecture).toContain("18 kB for the hardware checks");
		expect(architecture).toContain(
			"9 for the platforms, 8 for the apps, 5 for the packages",
		);
		expect(architecture).toContain("9 kB for the image reader");
		expect(architecture).toContain(
			"6 kB for the clients of the hosts other than GitHub",
		);
		expect(architecture).toContain(
			"2.5 kB for the code that asks Apple's lookup and Discord about a link",
		);
		expect(architecture).toContain(
			"1.6 kB for the readers of the services only the command line asks",
		);
		expect(architecture).toContain("5 kB for the TOML parser");
		expect(architecture).toContain(
			"2 kB for the reader of a library's entry files",
		);
		expect(architecture).toContain(
			"1 kB for the reader of a hardware project's files",
		);
		expect(architecture).toContain("1.5 kB for the starter README writer");
		expect(architecture).toContain("4 kB for the code that judges a program");
		expect(architecture).toContain("`gather-pages` (0.3 kB, budget 0.5)");
		expect(architecture).toContain("`pages` (0.7 kB, budget 1)");
		expect(architecture).toContain(
			"4 kB for the Queue page, 3.2 for the queue's own code, 1.5 for the CSV reader, 7 for the address readers the queue shares with the engine, 2.2 for the Rules page, 2 for the Settings page, 6 for the Packs page, 3 for the validator of a pack, 1 for the code that keeps a person's own packs and 1 for the comparison that a project checked again shows",
		);
	});

	it("name every file of checks that the registry loads, so that one added without a budget fails here and not in a person's browser", async () => {
		const budgets = JSON.parse(
			await readFile(join(root, "bundle-budget.json"), "utf8"),
		).budgets;
		for (const group of checkGroups) {
			expect(budgets, group.id).toHaveProperty(`group-${group.id}`);
		}
	});
});
