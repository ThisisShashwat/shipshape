// The checks that the command line tool works as a program, whatever form it is in: its version, the
// lists of rules and programs, a usage error, and whole checks that need no network (a Code URL that
// is not a repository link is answered without a single request). `smoke-cli.ts` runs them on the
// bundle and `smoke-sea.ts` on the executable.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import pkg from "../package.json" with { type: "json" };

/** The program and the arguments that start the tool: `[process.execPath, "dist-cli/shipshape.mjs"]`, or the path of an executable. */
export type Command = readonly [string, ...string[]];

function expect(ok: boolean, what: string, got: unknown): void {
	if (!ok) {
		throw new Error(`smoke test failed: ${what}. Got: ${JSON.stringify(got)}`);
	}
}

/**
 * Runs the checks against the tool started by `command`. `rowsFile` is where the test of `batch`
 * writes its one-row CSV: a folder that is rebuilt and not kept, so nothing is left behind.
 */
export function smoke(command: Command, rowsFile: string): void {
	const [program, ...fixed] = command;

	function shipshapeIn(
		env: Record<string, string | undefined>,
		...args: string[]
	) {
		const result = spawnSync(program, [...fixed, ...args], {
			encoding: "utf8",
			env: { ...process.env, NO_COLOR: "1", ...env },
		});
		if (result.error) throw result.error;
		return {
			code: result.status,
			out: result.stdout,
			err: result.stderr,
		};
	}

	const shipshape = (...args: string[]) => shipshapeIn({}, ...args);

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

	const programs = shipshape("programs", "--json");
	const listedPrograms = JSON.parse(programs.out);
	expect(
		programs.code === 0 &&
			listedPrograms.schemaVersion === 1 &&
			listedPrograms.programs.length >= 5 &&
			listedPrograms.programs.every(
				(program: { rules: unknown[] }) => program.rules.length > 0,
			),
		"programs --json exits 0 and lists the programs with their rules",
		{ code: programs.code, err: programs.err },
	);

	const unknownProgram = shipshape("check", "x", "--program", "nope");
	expect(
		unknownProgram.code === 4 &&
			unknownProgram.out === "" &&
			unknownProgram.err.includes("is not a program"),
		"check with a program that does not exist exits 4 and says so on stderr",
		unknownProgram,
	);

	// Outside a job (the variable is cleared, as a GitHub Actions run of this very test sets it) the
	// action command stops before any request and says what it needs.
	const outsideAJob = shipshapeIn({ GITHUB_REPOSITORY: "" }, "action");
	expect(
		outsideAJob.code === 4 &&
			outsideAJob.out === "" &&
			outsideAJob.err.includes("GITHUB_REPOSITORY"),
		"action outside a GitHub Actions job exits 4 and says what it needs on stderr",
		outsideAJob,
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

	// The checks of a kind of project are a separate file in the web app and part of this one: with a
	// type chosen, the hardware check runs here, offline, and says the repository was not read (a rule
	// that did not run would say it does not apply to the project).
	const hardware = shipshape(
		"check",
		"not a repository link",
		"--type",
		"hardware",
		"--json",
	);
	const hardwareReport = JSON.parse(hardware.out);
	const bomRule = hardwareReport.results?.find(
		(result: { ruleId: string }) => result.ruleId === "HW-BOM",
	);
	expect(
		hardware.code === 1 &&
			bomRule?.summary.includes("The repository was not read") &&
			hardwareReport.notImplemented.length === 0,
		"a check with --type hardware runs the hardware checks from the bundle, offline",
		{ code: hardware.code, err: hardware.err, bom: bomRule },
	);

	const withProgram = shipshape(
		"check",
		"not a repository link",
		"--program",
		"macondo",
		"--json",
	);
	const programReport = JSON.parse(withProgram.out);
	expect(
		withProgram.code === 1 &&
			programReport.program?.id === "macondo" &&
			programReport.program.results.length > 0,
		"a check with --program puts the program's rules in the report, offline",
		{ code: withProgram.code, err: withProgram.err },
	);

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
}
