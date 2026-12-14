import type { Status, Verdict } from "../model/outcome.ts";
import type { Snapshot } from "../report/snapshot.ts";
import type { Io } from "./io.ts";

const knownStatus: Record<Status, true> = {
	pass: true,
	fail: true,
	warn: true,
	review: true,
	na: true,
};

const knownVerdict: Record<Verdict, true> = {
	ready: true,
	"needs-changes": true,
	"not-eligible": true,
	undecided: true,
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const isKnown = (table: object, value: unknown): value is string =>
	typeof value === "string" && Object.hasOwn(table, value);

/** The rule id and status of each result, or nothing when the list is not a list of results. */
function statusesIn(results: unknown): [string, Status][] | undefined {
	if (!Array.isArray(results)) return undefined;
	const found: [string, Status][] = [];
	for (const item of results) {
		if (
			!isRecord(item) ||
			typeof item.ruleId !== "string" ||
			!isKnown(knownStatus, item.status)
		) {
			return undefined;
		}
		found.push([item.ruleId, item.status as Status]);
	}
	return found;
}

/** `https://github.com/Owner/Repo/` and `github.com/owner/repo.git` are one project. */
const projectOf = (url: string): string =>
	url
		.trim()
		.toLowerCase()
		.replace(/^https?:\/\/(www\.)?/, "")
		.replace(/\/+$/, "")
		.replace(/\.git$/, "");

/** What `--compare` needs of a report saved with `--json`: when it was made, its verdict and the status of each rule. */
function parseEarlier(
	text: string,
	codeUrl: string,
): { snapshot: Snapshot } | { message: string } {
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		return { message: "is not JSON: it should be a report saved with --json" };
	}
	if (!isRecord(value) || value.schemaVersion !== 1) {
		return {
			message:
				"is not a shipshape report of this version: it should be one saved with --json",
		};
	}
	const submission = isRecord(value.submission) ? value.submission : {};
	const universal = statusesIn(value.results);
	const program = isRecord(value.program)
		? statusesIn(value.program.results)
		: [];
	if (
		universal === undefined ||
		program === undefined ||
		!isKnown(knownVerdict, value.verdict) ||
		typeof value.generatedAt !== "string" ||
		typeof submission.codeUrl !== "string"
	) {
		return { message: "does not hold the results of a shipshape report" };
	}
	if (projectOf(submission.codeUrl) !== projectOf(codeUrl)) {
		return {
			message: `is a report of ${submission.codeUrl}, not of ${codeUrl}`,
		};
	}
	return {
		snapshot: {
			at: value.generatedAt,
			verdict: value.verdict as Verdict,
			statuses: Object.fromEntries([...universal, ...program]),
		},
	};
}

/** The report `--compare` names, read, or the sentence that says what is wrong with it. */
export async function loadEarlier(
	path: string,
	codeUrl: string,
	io: Io,
): Promise<{ snapshot: Snapshot } | { message: string }> {
	let text: string;
	try {
		text = await io.readFile(path);
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		return { message: `the report ${path} cannot be read: ${reason}` };
	}
	const parsed = parseEarlier(text, codeUrl);
	return "message" in parsed
		? { message: `${path} ${parsed.message}` }
		: parsed;
}
