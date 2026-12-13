import type { RowSummary } from "../report/batch-summary.ts";

/** The file in the `--out` folder that says which rows are done. It is what `--resume` goes by. */
export const stateFileName = "batch-state.json";

/**
 * What a batch writes down as it goes: the Code URL of every row of the file (to know it is the
 * same file when it continues) and the summary of each row that is done. No personal data: there
 * is no field for any.
 */
export type BatchState = {
	schemaVersion: 1;
	codeUrls: string[];
	/** The id of the program the rows were checked against, when there was one: a run continues only with the same. */
	program?: string;
	/** For a pack file (`--program-file`): a fingerprint of what it said, since the same id can be a file that has changed. */
	programHash?: string;
	done: RowSummary[];
};

export function stateText(state: BatchState): string {
	return `${JSON.stringify(state, null, 2)}\n`;
}

const verdicts = ["ready", "needs-changes", "not-eligible", "undecided"];
const countKeys = [
	"failed",
	"warnings",
	"waiting",
	"unreadable",
	"passed",
	"notApplicable",
];

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

function isRowSummary(value: unknown): value is RowSummary {
	return (
		isObject(value) &&
		Number.isInteger(value.row) &&
		typeof value.codeUrl === "string" &&
		typeof value.verdict === "string" &&
		verdicts.includes(value.verdict) &&
		isObject(value.counts) &&
		countKeys.every((key) => typeof value.counts?.[key as never] === "number")
	);
}

/** The state file read, or a sentence saying it is not one shipshape wrote. */
export function parseState(
	text: string,
): { state: BatchState } | { message: string } {
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		return { message: `${stateFileName} is not valid JSON.` };
	}
	if (
		!isObject(value) ||
		value.schemaVersion !== 1 ||
		!Array.isArray(value.codeUrls) ||
		!value.codeUrls.every((url) => typeof url === "string") ||
		(value.program !== undefined && typeof value.program !== "string") ||
		(value.programHash !== undefined &&
			typeof value.programHash !== "string") ||
		!Array.isArray(value.done) ||
		!value.done.every(isRowSummary)
	) {
		return { message: `${stateFileName} is not one that shipshape wrote.` };
	}
	return {
		state: {
			schemaVersion: 1,
			codeUrls: value.codeUrls as string[],
			...(typeof value.program === "string" ? { program: value.program } : {}),
			...(typeof value.programHash === "string"
				? { programHash: value.programHash }
				: {}),
			done: value.done as RowSummary[],
		},
	};
}

/** Whether the state was written for a file with these Code URLs, row for row. */
export function isStateOf(
	state: BatchState,
	codeUrls: readonly string[],
): boolean {
	return (
		state.codeUrls.length === codeUrls.length &&
		state.codeUrls.every((url, at) => url === codeUrls[at])
	);
}
