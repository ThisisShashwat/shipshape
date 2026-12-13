// Checks the folder the release workflow has put its artifacts together in.
//
//   node scripts/check-release-files.ts release-files
//
// Lists the folder, then exits 1 if a file of a release is missing, one that does not belong is there,
// or a sum file names another file than the program it sits beside (`sha256sum --check` then checks
// that each sum matches its program; the workflow runs it next).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { nameProblems, programs, sumIsFor } from "./release-files.ts";

const folder = process.argv[2];
if (folder === undefined) {
	throw new Error("usage: node scripts/check-release-files.ts <folder>");
}

const names = readdirSync(folder).sort();
for (const name of names) {
	console.log(
		`${String(statSync(join(folder, name)).size).padStart(11)}  ${name}`,
	);
}

const problems = [
	...nameProblems(names),
	...programs
		.filter((program) => names.includes(`${program}.sha256`))
		.filter(
			(program) =>
				!sumIsFor(
					program,
					readFileSync(join(folder, `${program}.sha256`), "utf8"),
				),
		)
		.map(
			(program) =>
				`${program}.sha256 does not name ${program} in the form sha256sum reads`,
		),
];
for (const problem of problems) console.error(problem);
process.exitCode = problems.length === 0 ? 0 : 1;
