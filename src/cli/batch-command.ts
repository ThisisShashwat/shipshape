import { join } from "node:path";
import { verdictText } from "../catalogue/verdict-text.ts";
import { whyText } from "../catalogue/why-text.ts";
import {
	type BatchEntry,
	type BatchResult,
	runBatch,
} from "../engine/batch.ts";
import { importRows } from "../engine/import.ts";
import type { ProgramPack } from "../model/program.ts";
import type { Submission } from "../model/submission.ts";
import {
	type RowSummary,
	summariseRow,
	summaryCsv,
	summaryText,
} from "../report/batch-summary.ts";
import { toJson } from "../report/json.ts";
import type { BatchCommand } from "./args.ts";
import {
	type BatchState,
	isStateOf,
	parseState,
	stateFileName,
	stateText,
} from "./batch-state.ts";
import { chooseStyle } from "./color.ts";
import {
	concurrency,
	loadAnswers,
	markdownWithComment,
	packFingerprint,
	resolveProgram,
	tokenFrom,
	transportFor,
} from "./common.ts";
import { couldNotRun } from "./exit-code.ts";
import type { Deps, Io } from "./io.ts";
import { toolVersion } from "./version.ts";

const summaryFileName = "summary.csv";

/** `row-007.md`: the number is padded to at least three digits, or to as many as the file has rows. */
function rowFileName(row: number, rows: number, format: "md" | "json"): string {
	const width = Math.max(3, String(rows).length);
	return `row-${String(row).padStart(width, "0")}.${format}`;
}

type Rows = { submissions: Submission[]; ignoredColumns: number };

/** The file read as submissions, or the sentence that says why not. A row that cannot be used stops everything before a request is made. */
async function readRows(
	path: string,
	io: Io,
): Promise<Rows | { message: string }> {
	let text: string;
	try {
		text = await io.readFile(path);
	} catch (error) {
		const reason = error instanceof Error ? error.message : String(error);
		return { message: `the file ${path} cannot be read: ${reason}` };
	}
	const result = importRows(text);
	if (!result.ok) return { message: `${path}: ${result.message}` };
	const { rows, problems, ignoredColumns } = result.value;
	if (problems.length > 0) {
		return {
			message: `${path} has rows that cannot be used, so nothing was checked:\n  ${problems.map((problem) => problem.message).join("\n  ")}\nFix them and run the command again.`,
		};
	}
	if (rows.length === 0) return { message: `${path} has no rows to check.` };
	return { submissions: rows.map((row) => row.submission), ignoredColumns };
}

type Chosen = { program?: ProgramPack };

/** What a run's state remembers of its program: the id, and for a pack file a fingerprint of the file's content. */
function programState(
	command: BatchCommand,
	chosen: Chosen,
): Pick<BatchState, "program" | "programHash"> {
	if (!chosen.program) return {};
	return {
		program: chosen.program.id,
		...(command.programFile === undefined
			? {}
			: { programHash: packFingerprint(chosen.program) }),
	};
}

/** The sentence that says a run was made with another program, or with another version of the pack file, or nothing when it is the same. */
function programMismatch(
	out: string,
	state: BatchState,
	command: BatchCommand,
	chosen: Chosen,
): string | undefined {
	const now = programState(command, chosen);
	if (state.program === now.program && state.programHash === now.programHash) {
		return undefined;
	}
	if (state.program !== undefined && state.program === now.program) {
		return `${out} holds rows checked with an earlier version of the pack in ${command.programFile} (the file has changed since). Run it with the file as it was to continue, or choose another folder.`;
	}
	const used = (s: Pick<BatchState, "program" | "programHash">) =>
		s.program === undefined
			? "no program"
			: s.programHash === undefined
				? `--program ${s.program}`
				: `a --program-file pack with the id ${s.program}`;
	return `${out} holds rows checked with ${used(state)}, and this command uses ${used(now)}. Run it with the same option to continue, or choose another folder.`;
}

/**
 * The folder results go to: a new run needs one with none of its files in it (nothing is
 * overwritten), and a run that continues needs the state of the earlier run for this same file.
 * Returns the rows that earlier run did.
 */
async function openFolder(
	command: BatchCommand,
	chosen: Chosen,
	submissions: readonly Submission[],
	io: Io,
): Promise<{ done: RowSummary[] } | { message: string }> {
	const { out } = command;
	if (out === undefined) return { done: [] };
	const statePath = join(out, stateFileName);
	if (await io.exists(statePath)) {
		if (!command.resume) {
			return {
				message: `${out} holds the results of an earlier run (${stateFileName}). Add --resume to continue it, or choose another folder.`,
			};
		}
		const parsed = parseState(await io.readFile(statePath));
		if ("message" in parsed) return { message: `${out}: ${parsed.message}` };
		if (
			!isStateOf(
				parsed.state,
				submissions.map((s) => s.codeUrl),
			)
		) {
			return {
				message: `${out} holds the results for a different file (its Code URLs are not these). Choose another folder.`,
			};
		}
		const mismatch = programMismatch(out, parsed.state, command, chosen);
		if (mismatch) return { message: mismatch };
		return { done: parsed.state.done };
	}
	if (command.resume) {
		return {
			message: `--resume needs the --out folder of an earlier run, and ${out} holds none (it has no ${stateFileName}).`,
		};
	}
	const files = [
		summaryFileName,
		...submissions.map((_, at) =>
			rowFileName(at + 1, submissions.length, command.format),
		),
	];
	for (const file of files) {
		if (await io.exists(join(out, file))) {
			return {
				message: `${join(out, file)} is there already, and a new run does not overwrite it. Choose another folder.`,
			};
		}
	}
	return { done: [] };
}

/** Why a run stopped before its last row, and how to go on. */
function stoppedMessage(
	stopped: NonNullable<BatchResult["stopped"]>,
	done: number,
	total: number,
	command: BatchCommand,
	hasToken: boolean,
): string {
	const how = command.out
		? "Run the same command with --resume to continue."
		: "Nothing was saved, because no --out folder was given: use --out <folder> to be able to continue a run that stops.";
	const token =
		stopped.why.reason === "rate-limited" && !hasToken
			? " A GitHub token in the GITHUB_TOKEN environment variable raises the limit to 5,000 requests an hour."
			: "";
	return `shipshape: stopped before row ${stopped.row}: ${whyText(stopped.why)}. ${done} of ${total} rows are done. ${how}${token}\n`;
}

/**
 * `shipshape batch`: read a file of submissions, check the rows one after another, and print a table
 * of the verdicts. With `--out` it also writes a report for each row and `summary.csv`, as the rows
 * finish, so a run that stops (GitHub's limit) can continue with `--resume`. Exit 0 when every row is
 * ready, 1 when some row is not, 4 when the run could not be done or did not reach the last row.
 */
export async function runBatchCommand(
	command: BatchCommand,
	io: Io,
	deps: Deps,
): Promise<number> {
	const fail = (message: string) => {
		io.err(`shipshape: ${message}\n`);
		return couldNotRun;
	};
	const rows = await readRows(command.file, io);
	if ("message" in rows) return fail(rows.message);
	const { submissions } = rows;
	const chosen = await resolveProgram(command, io);
	if ("message" in chosen) return fail(chosen.message);
	const loaded = await loadAnswers(
		command.answersPath,
		io,
		false,
		chosen.program,
	);
	if ("message" in loaded) return fail(loaded.message);
	const opened = await openFolder(command, chosen, submissions, io);
	if ("message" in opened) return fail(opened.message);
	if (rows.ignoredColumns > 0) {
		io.err(
			`shipshape: ${rows.ignoredColumns} columns of ${command.file} are not ones shipshape reads, and were dropped.\n`,
		);
	}
	const { out } = command;
	if (out !== undefined) await io.makeFolder(out);

	// Each finished row is written at once, one write after another, so a run that is cut off keeps what it did.
	const done = [...opened.done];
	const codeUrls = submissions.map((submission) => submission.codeUrl);
	let failure: unknown;
	let saving: Promise<void> = Promise.resolve();
	const save = (entry: BatchEntry) => {
		if (out === undefined) return;
		saving = saving
			.then(async () => {
				const report = entry.report;
				const text =
					command.format === "json"
						? toJson(report)
						: markdownWithComment(report);
				await io.writeFile(
					join(out, rowFileName(entry.row, submissions.length, command.format)),
					text,
				);
				done.push(summariseRow(entry.row, report));
				await io.writeFile(
					join(out, stateFileName),
					stateText({
						schemaVersion: 1,
						codeUrls,
						...programState(command, chosen),
						done,
					}),
				);
			})
			.catch((error) => {
				failure ??= error;
			});
	};

	const token = tokenFrom(io.env);
	const result = await runBatch(submissions, transportFor(token, deps), {
		toolVersion,
		concurrency,
		hasToken: token !== undefined,
		answers: loaded.answers,
		...chosen,
		skip: opened.done.map((row) => row.row),
		...(deps.now ? { now: deps.now } : {}),
		onRow: (entry, total) => {
			io.err(
				`row ${entry.row} of ${total}: ${verdictText[entry.report.verdict].label}\n`,
			);
			save(entry);
		},
	});
	await saving;
	if (failure) throw failure;

	const all = [
		...opened.done,
		...result.entries.map((entry) => summariseRow(entry.row, entry.report)),
	];
	if (out !== undefined) {
		await io.writeFile(join(out, summaryFileName), summaryCsv(all));
	}
	io.out(
		summaryText(
			all,
			submissions.length,
			result.stopped,
			chooseStyle(command.noColor, io),
		),
	);
	if (out !== undefined) {
		io.out(
			`Results are in ${out}: ${summaryFileName} and one report for each row.\n`,
		);
	}
	if (result.stopped) {
		io.err(
			stoppedMessage(
				result.stopped,
				all.length,
				submissions.length,
				command,
				token !== undefined,
			),
		);
		return couldNotRun;
	}
	return all.every((row) => row.verdict === "ready") ? 0 : 1;
}
