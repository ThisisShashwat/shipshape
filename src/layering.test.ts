// The layering rules of docs/architecture.md live in nine hand-written override blocks of
// biome.json. A typo in one glob would switch a layer rule off and nothing else would notice, so
// this test runs the real Biome with a copy of that configuration on a small synthetic project
// (written by the test, under the ignored .tmp folder) with one import the rules must flag and one
// they must allow for each layer.
import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("../", import.meta.url));
const folder = join(root, ".tmp", "layering");
const biome = join(root, "node_modules", "@biomejs", "biome", "bin", "biome");

type Rule = "restricted-import" | "node-module" | "import-cycle";

const ruleOfCategory: Record<string, Rule> = {
	"lint/style/noRestrictedImports": "restricted-import",
	"lint/correctness/noNodejsModules": "node-module",
	"lint/suspicious/noImportCycles": "import-cycle",
};

/** The files of one case, and the rule each of them must be flagged by (a file not listed must be clean). */
interface Case {
	files: Record<string, string>;
	flagged: Record<string, Rule>;
}

/** A single file whose only import is `from`, flagged by `rule` or, with no rule, allowed. */
function importing(path: string, from: string, rule?: Rule): Case {
	const files = {
		[path]: `import { thing } from "${from}";\n\nexport const used = thing;\n`,
	};
	return { files, flagged: rule ? { [path]: rule } : {} };
}

/** Two files that import each other, as values or as types only: both are in the cycle. */
function cycle(a: string, b: string, kind: "import" | "import type"): Case {
	const code = (other: string) =>
		`${kind} { thing } from "./${other}";\n\nexport type Used = typeof thing;\n`;
	return {
		files: {
			[a]: code(b.split("/").pop() as string),
			[b]: code(a.split("/").pop() as string),
		},
		flagged: { [a]: "import-cycle", [b]: "import-cycle" },
	};
}

const cases: Record<string, Case> = {
	"model imports catalogue": importing(
		"src/model/to-catalogue.ts",
		"../catalogue/rules.ts",
		"restricted-import",
	),
	"model imports web": importing(
		"src/model/to-web.ts",
		"../web/app.tsx",
		"restricted-import",
	),
	"model imports its own folder": importing(
		"src/model/sibling.ts",
		"./other.ts",
	),
	"catalogue imports fetch": importing(
		"src/catalogue/to-fetch.ts",
		"../fetch/github.ts",
		"restricted-import",
	),
	"catalogue imports model": importing(
		"src/catalogue/to-model.ts",
		"../model/types.ts",
	),
	"fetch imports analyse": importing(
		"src/fetch/to-analyse.ts",
		"../analyse/readme.ts",
		"restricted-import",
	),
	"fetch imports model": importing(
		"src/fetch/to-model.ts",
		"../model/types.ts",
	),
	"analyse imports fetch": importing(
		"src/analyse/to-fetch.ts",
		"../fetch/github.ts",
		"restricted-import",
	),
	"analyse imports catalogue": importing(
		"src/analyse/to-catalogue.ts",
		"../catalogue/hosts.ts",
	),
	"checks imports engine": importing(
		"src/checks/to-engine.ts",
		"../engine/run.ts",
		"restricted-import",
	),
	"checks imports fetch": importing(
		"src/checks/to-fetch.ts",
		"../fetch/github.ts",
		"restricted-import",
	),
	"checks imports analyse": importing(
		"src/checks/to-analyse.ts",
		"../analyse/readme.ts",
	),
	"engine imports report": importing(
		"src/engine/to-report.ts",
		"../report/markdown.ts",
		"restricted-import",
	),
	"engine imports cli": importing(
		"src/engine/to-cli.ts",
		"../cli/run.ts",
		"restricted-import",
	),
	"engine imports checks": importing(
		"src/engine/to-checks.ts",
		"../checks/registry.ts",
	),
	"engine imports fetch": importing(
		"src/engine/to-fetch.ts",
		"../fetch/github.ts",
	),
	"report imports engine": importing(
		"src/report/to-engine.ts",
		"../engine/run.ts",
		"restricted-import",
	),
	"report imports analyse": importing(
		"src/report/to-analyse.ts",
		"../analyse/readme.ts",
		"restricted-import",
	),
	"report imports catalogue": importing(
		"src/report/to-catalogue.ts",
		"../catalogue/sources.ts",
	),
	"cli imports web": importing(
		"src/cli/to-web.ts",
		"../web/app.tsx",
		"restricted-import",
	),
	"cli imports the browser transport": importing(
		"src/cli/to-browser.ts",
		"../fetch/browser.ts",
		"restricted-import",
	),
	"cli imports the Node transport": importing(
		"src/cli/to-node.ts",
		"../fetch/node.ts",
	),
	"web imports cli": importing(
		"src/web/to-cli.ts",
		"../cli/run.ts",
		"restricted-import",
	),
	"web imports the Node transport": importing(
		"src/web/to-node.ts",
		"../fetch/node.ts",
		"restricted-import",
	),
	"web imports the fixture loader": importing(
		"src/web/to-disk.ts",
		"../fetch/fixture-disk.ts",
		"restricted-import",
	),
	"web imports the browser transport": importing(
		"src/web/to-browser.ts",
		"../fetch/browser.ts",
	),
	"a web test imports cli": importing(
		"src/web/to-cli.test.ts",
		"../cli/run.ts",
		"restricted-import",
	),
	"a web test imports the Node transport": importing(
		"src/web/to-node.test.tsx",
		"../fetch/node.ts",
		"restricted-import",
	),
	"a web test imports the fixture loader": importing(
		"src/web/to-disk.test.ts",
		"../fetch/fixture-disk.ts",
	),

	"model uses a Node module": importing(
		"src/model/uses-fs.ts",
		"node:fs",
		"node-module",
	),
	"analyse uses a Node module without the prefix": importing(
		"src/analyse/uses-path.ts",
		"path",
		"node-module",
	),
	"the browser transport uses a Node module": importing(
		"src/fetch/browser.ts",
		"node:fs",
		"node-module",
	),
	"web uses a Node module": importing(
		"src/web/uses-os.ts",
		"node:os",
		"node-module",
	),
	"the Node transport uses a Node module": importing(
		"src/fetch/node.ts",
		"node:fs",
	),
	"the fixture loader uses a Node module": importing(
		"src/fetch/fixture-disk.ts",
		"node:fs/promises",
	),
	"cli uses a Node module": importing("src/cli/uses-fs.ts", "node:fs"),
	"a script uses a Node module": importing("scripts/uses-fs.ts", "node:fs"),
	"an end-to-end test uses a Node module": importing(
		"e2e/uses-fs.ts",
		"node:fs",
	),
	"a unit test uses a Node module": importing(
		"src/model/uses-fs.test.ts",
		"node:fs",
	),
	"a component test uses a Node module": importing(
		"src/web/uses-fs.test.tsx",
		"node:fs",
	),
	"a config file uses a Node module": importing("vite.config.ts", "node:fs"),

	"two files import each other": cycle(
		"src/engine/cycle-a.ts",
		"src/engine/cycle-b.ts",
		"import",
	),
	"two files import each other's types": cycle(
		"src/engine/type-a.ts",
		"src/engine/type-b.ts",
		"import type",
	),
	"one file imports another that imports nothing": {
		files: {
			"src/engine/chain-a.ts":
				'import { thing } from "./chain-b.ts";\n\nexport const used = thing;\n',
			"src/engine/chain-b.ts": "export const thing = 1;\n",
		},
		flagged: {},
	},
};

/** The rules Biome reported for each file, found once for the whole table. */
const found = new Map<string, Set<Rule>>();

beforeAll(async () => {
	const config = JSON.parse(await readFile(join(root, "biome.json"), "utf8"));
	// The copy lives outside any repository, so it must not ask for the git ignore file.
	delete config.vcs;
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, "biome.json"), JSON.stringify(config));
	for (const { files } of Object.values(cases)) {
		for (const [path, code] of Object.entries(files)) {
			await mkdir(dirname(join(folder, path)), { recursive: true });
			await writeFile(join(folder, path), code);
		}
	}
	const run = spawnSync(
		process.execPath,
		[
			biome,
			"lint",
			"--reporter=json",
			"--colors=off",
			"--max-diagnostics=none",
			`--config-path=${folder}`,
			folder,
		],
		{ cwd: folder, encoding: "utf8", timeout: 60_000 },
	);
	if (run.error) throw run.error;
	const { diagnostics } = JSON.parse(run.stdout) as {
		diagnostics: { category: string; location?: { path?: string } }[];
	};
	for (const { category, location } of diagnostics) {
		const rule = ruleOfCategory[category];
		if (!rule || !location?.path) continue;
		const path = location.path.replaceAll("\\", "/");
		found.set(path, (found.get(path) ?? new Set()).add(rule));
	}
}, 60_000);

describe("the layering rules of biome.json", () => {
	it("ran on the synthetic project and flagged something", () => {
		expect(found.size).toBeGreaterThan(0);
	});

	describe.each(Object.entries(cases))("%s", (_name, { files, flagged }) => {
		it.each(Object.keys(files))("%s", (path) => {
			const expected = flagged[path];
			expect([...(found.get(path) ?? [])]).toEqual(expected ? [expected] : []);
		});
	});
});
