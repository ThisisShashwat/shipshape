// Fails when a JavaScript file of the built web app is bigger, gzipped, than its budget in
// bundle-budget.json (the budgets and the reason for them are in docs/architecture.md, "Size").
// A file whose name has no budget fails too: a new chunk has to be given one on purpose.
//
//   node scripts/check-bundle-size.ts [dist folder] [budget file]     (after `npm run build`)
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const dist = process.argv[2] ?? "dist";
const budgetFile = process.argv[3] ?? "bundle-budget.json";

/** `engine-modules-Cy8Qb-9p.js` is the file `engine-modules`: Rollup adds an 8 character hash. */
function nameOf(file: string): string | undefined {
	return /^(.+)-[A-Za-z0-9_-]{8}\.js$/.exec(file)?.[1];
}

function kilobytes(bytes: number): string {
	return `${(bytes / 1000).toFixed(2)} kB`;
}

function problemWith(
	file: string,
	bytes: number,
	budgets: Record<string, number>,
) {
	const name = nameOf(file);
	const budget = name === undefined ? undefined : budgets[name];
	if (budget === undefined) {
		return `${file} (${kilobytes(bytes)} gzipped) has no budget: add its name to ${budgetFile}`;
	}
	if (bytes > budget * 1000) {
		return `${file} is ${kilobytes(bytes)} gzipped, over its budget of ${budget} kB: make it smaller, or change the budget in ${budgetFile} and docs/architecture.md with the reason`;
	}
	return undefined;
}

const budgets: Record<string, number> = JSON.parse(
	readFileSync(budgetFile, "utf8"),
).budgets;
const assets = join(dist, "assets");
const files = readdirSync(assets).filter((file) => file.endsWith(".js"));
if (files.length === 0) {
	throw new Error(`no JavaScript files in ${assets}: run npm run build first`);
}

const problems: string[] = [];
for (const file of files) {
	const bytes = gzipSync(readFileSync(join(assets, file))).length;
	const budget = budgets[nameOf(file) ?? ""];
	console.log(`${file}: ${kilobytes(bytes)} gzipped of ${budget ?? "no"} kB`);
	const problem = problemWith(file, bytes, budgets);
	if (problem) problems.push(problem);
}
if (problems.length > 0) {
	console.error(problems.join("\n"));
	process.exit(1);
}
