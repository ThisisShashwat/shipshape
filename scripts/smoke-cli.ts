// Runs the built command line bundle, `dist-cli/shipshape.mjs`, and checks that it works as a
// program: its version, the list of rules, a usage error, and a whole check that needs no network
// (a Code URL that is not a repository link is answered without a single request).
//
//   node scripts/smoke-cli.ts      (after `npm run build:cli`; `npm test` does both)
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import pkg from "../package.json" with { type: "json" };

const bundle = "dist-cli/shipshape.mjs";

function shipshape(...args: string[]) {
	const result = spawnSync(process.execPath, [bundle, ...args], {
		encoding: "utf8",
		env: { ...process.env, NO_COLOR: "1" },
	});
	if (result.error) throw result.error;
	return {
		code: result.status,
		out: result.stdout,
		err: result.stderr,
	};
}

function expect(ok: boolean, what: string, got: unknown): void {
	if (!ok) {
		throw new Error(`smoke test failed: ${what}. Got: ${JSON.stringify(got)}`);
	}
}

const version = shipshape("--version");
expect(
	version.code === 0 && version.out === `shipshape ${pkg.version}\n`,
	"--version prints the version of package.json and exits 0",
	version,
);

const rules = shipshape("rules", "--json");
const listed = JSON.parse(rules.out);
expect(
	rules.code === 0 &&
		listed.schemaVersion === 1 &&
		Array.isArray(listed.rules) &&
		listed.rules.length > 0,
	"rules --json exits 0 and lists the rules",
	{ code: rules.code, err: rules.err },
);

const usage = shipshape("check");
expect(
	usage.code === 4 &&
		usage.out === "" &&
		usage.err.includes("needs the Code URL"),
	"check with no Code URL exits 4 and says so on stderr",
	usage,
);

const checked = shipshape("check", "not a repository link", "--json");
const report = JSON.parse(checked.out);
expect(
	checked.code === 1 &&
		report.schemaVersion === 1 &&
		report.verdict === "needs-changes" &&
		report.tool.version === pkg.version,
	"a check with a Code URL that is no repository link runs the whole engine, offline, and exits 1",
	{ code: checked.code, verdict: report.verdict, err: checked.err },
);

// The file goes in the build folder, which is rebuilt and not kept, so nothing is left behind.
const rowsFile = "dist-cli/smoke-rows.csv";
writeFileSync(
	rowsFile,
	"Code URL,Description,Email\nnot a repository link,A made-up row,someone@example.test\n",
);
const batch = shipshape("batch", rowsFile);
expect(
	batch.code === 1 &&
		batch.out.includes("1 of 1 rows checked: 0 ready, 1 needs changes") &&
		!`${batch.out}${batch.err}`.includes("someone@example.test"),
	"batch reads a CSV, checks its row offline, prints the table, and keeps no email",
	{ code: batch.code, out: batch.out, err: batch.err },
);

console.log("cli smoke test ok");
