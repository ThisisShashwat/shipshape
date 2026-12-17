import { computed, effect, signal, untracked } from "@preact/signals";
import type { BatchEntry } from "../engine/batch.ts";
import { estimateRequests } from "../engine/estimate.ts";
import { type Imported, importRows } from "../engine/import.ts";
import type { Answers } from "../engine/run.ts";
import type { Transport } from "../fetch/transport.ts";
import type { Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { ProgramPack } from "../model/program.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { submissionKey } from "./check-run.ts";
import { EngineLoadError, loadEngine, loadedEngine } from "./engine.ts";
import { builtInPrograms, type ProgramSource } from "./programs.ts";
import type { CommentRow } from "./queue-comments.ts";
import {
	type Filter,
	filterRows,
	nextWaitingRow,
	type QueueRowView,
	type RowSummary,
	type Sort,
	sortRows,
	summarise,
} from "./queue-view.ts";
import {
	createPersistence,
	emptyQueue,
	maxQueueRows,
	type Persistence,
	type SavedQueue,
} from "./storage.ts";
import type { CheckStore } from "./store.ts";
import { toolVersion } from "./version.ts";

/** What the person sees of a pasted or chosen file before anything runs. */
export type Preview =
	| { ok: true; imported: Imported; truncated: boolean }
	| { ok: false; message: string };

/** Where the queue's run is. A rate-limit stop and a pause both keep every row done and go on from the next one. */
export type RunState =
	| { status: "idle" }
	| { status: "running" }
	| { status: "paused" }
	| { status: "limited"; why: Why }
	| { status: "finished" }
	| {
			status: "failed";
			message: string;
			/** The code of the checks could not be fetched (offline, say): no row was read. */
			engineMissing?: true;
	  };

export type QueueOptions = {
	now?: () => Date;
	persistence?: Persistence;
	saved?: SavedQueue;
	/** The answers kept, by project: the table counts the questions still waiting with them applied. */
	answers: { readonly value: Readonly<Record<string, Answers>> };
	/** Where a row is opened. */
	check: CheckStore;
	/** The id of the program whose rules are checked too (empty: none). Rows read are judged again at once with a new choice, from the facts they have. */
	program?: { readonly value: string };
	/** Where the pack of that program comes from. Default: the built-in packs only. */
	programs?: ProgramSource;
};

/** One object for "no answers yet", so that a row without answers is the same input each time (see `summaryOf`). */
const noAnswers: Answers = {};

/** Whether a row's check kept the repository's facts: then the pages can be read from them with no GitHub request. */
const repositoryKept = ({ repo, tree, files, readme, languages }: Facts) =>
	[repo, tree, files, readme, languages].every((fact) => fact?.ok);

/**
 * The queue: rows read from a file or pasted rows, run one after another through `runBatch`, with a
 * verdict for each. The rows' facts stay in memory (so a row opens with no request); what is kept
 * between visits is the rows and a small summary of each checked row, so a reload shows the table
 * and opening a row checks it again.
 */
export function createQueueStore(transport: Transport, options: QueueOptions) {
	const persistence = options.persistence ?? createPersistence(undefined);
	const saved = options.saved ?? emptyQueue;
	const clock = options.now ? { now: options.now } : {};

	const programId = () => options.program?.value ?? "";
	const programs = options.programs ?? builtInPrograms;

	const rows = signal(saved.rows);
	/**
	 * The summaries kept from an earlier visit, by the row's number in the file. They were worked out
	 * for the program that was chosen then, and a summary has no facts to be judged again with, so
	 * with another program chosen now they are not kept: those rows are checked again.
	 */
	const kept = signal<Record<string, RowSummary>>(
		(saved.program ?? "") === programId() ? saved.results : {},
	);
	/** The rows checked in this visit, by position in the queue (1 is the first row). */
	const entries = signal<ReadonlyMap<number, BatchEntry>>(new Map());
	const preview = signal<Preview | undefined>(undefined);
	const run = signal<RunState>({ status: "idle" });
	/** Set while the pages of rows already read are being read for the chosen program: how many rows there are and how many are done. */
	const reading = signal<{ done: number; total: number } | undefined>(
		undefined,
	);
	const filter = signal<Filter>("all");
	const sort = signal<Sort>("row");
	let pauseRequested = false;
	/** Counts the times the results were cleared, so a run that was cleared under it does not write back. */
	let epoch = 0;

	/**
	 * The summary of a checked row, kept until its facts, its answers or the pack that is judged
	 * with it change. A report costs tens of milliseconds to build, and the table is worked out again
	 * each time a row arrives, so without this a queue of n rows built about n squared reports. The
	 * pack is looked up on every call (a person's pack is a signal, so an edit reaches the table),
	 * and it is the pack itself that is kept, not its id: an edited pack keeps its id.
	 */
	const summaryCache = new WeakMap<
		BatchEntry,
		{
			answers: Answers;
			pack: ProgramPack | undefined;
			summary: RowSummary;
		}
	>();
	function summaryOf(
		entry: BatchEntry,
		answers: Answers,
		program: string,
	): RowSummary {
		const pack = programs.loaded(program);
		const cached = summaryCache.get(entry);
		if (cached?.answers === answers && cached.pack === pack) {
			return cached.summary;
		}
		const summary = summarise(reportOf(entry, answers, pack));
		summaryCache.set(entry, { answers, pack, summary });
		return summary;
	}

	/** The report of a checked row, with the answers kept for it applied and judged with the pack of the chosen program, if any. */
	function reportOf(
		entry: BatchEntry,
		answers: Answers,
		pack: ProgramPack | undefined,
	): Report {
		return loadedEngine().buildReport(entry.facts, answers, {
			toolVersion,
			...clock,
			...(pack ? { program: pack } : {}),
		});
	}

	const answersFor = (submission: Submission): Answers =>
		options.answers.value[submissionKey(submission)] ?? noAnswers;

	/** What the table says of each checked row, with the answers kept so far applied (a row is checked only once the engine is loaded). */
	const summaries = computed(() => {
		const result: Record<string, RowSummary> = { ...kept.value };
		const program = programId();
		for (const [position, entry] of entries.value) {
			const row = rows.value[position - 1];
			if (!row) continue;
			result[String(row.row)] = summaryOf(
				entry,
				answersFor(row.submission),
				program,
			);
		}
		return result;
	});

	// Another program, or none, or the same pack edited or deleted: the summaries kept from an earlier
	// visit are for the old one. A pack arriving (it was not loaded yet) is not a change.
	let keptFor = programId();
	let keptPack = programs.loaded(keptFor);
	effect(() => {
		const chosen = options.program?.value ?? "";
		const pack = programs.loaded(chosen);
		const another =
			chosen !== keptFor || (keptPack !== undefined && pack !== keptPack);
		keptFor = chosen;
		keptPack = pack;
		if (another) kept.value = {};
	});

	const all = computed<QueueRowView[]>(() =>
		rows.value.map((row) => {
			const summary = summaries.value[String(row.row)];
			return summary ? { ...row, summary } : row;
		}),
	);

	/** The rows in view: filtered, then sorted. */
	const view = computed(() =>
		sortRows(filterRows(all.value, filter.value), sort.value),
	);

	// What is kept follows the rows and their summaries (not the first time: nothing has changed yet).
	let firstWrite = true;
	effect(() => {
		const program = programId();
		const next = {
			rows: rows.value,
			results: summaries.value,
			...(program === "" ? {} : { program }),
		};
		if (firstWrite) {
			firstWrite = false;
			return;
		}
		persistence.update({ queue: next });
	});

	/** Rows that have a summary from an earlier visit but whose facts are gone: they are not read again unless asked. */
	function keptPositions(): number[] {
		return rows.value.flatMap((row, index) =>
			kept.value[String(row.row)] && !entries.value.has(index + 1)
				? [index + 1]
				: [],
		);
	}

	/**
	 * The rows read in this visit that lack what the chosen program's rules read (the HTML pages) and
	 * whose repository was read whole, so that the pages can be read with no GitHub request.
	 */
	function rowsToRead(): number[] {
		const pack = programs.loaded(programId());
		if (!pack || entries.value.size === 0) return [];
		const { lacksProgramFacts } = loadedEngine();
		return [...entries.value].flatMap(([position, entry]) =>
			lacksProgramFacts(entry.facts, pack) && repositoryKept(entry.facts)
				? [position]
				: [],
		);
	}

	/**
	 * Carry those rows' checks on, one row at a time: what each read from GitHub is kept, the pages
	 * come from the raw host, and the row is judged with the program's pack. Returns true when it
	 * stopped because a pause was asked. A program chosen again while this reads is left to the caller.
	 */
	async function readPages(current: () => boolean): Promise<boolean> {
		const chosen = programId();
		const pack = programs.loaded(chosen);
		const wanted = rowsToRead();
		if (!pack || wanted.length === 0) return false;
		reading.value = { done: 0, total: wanted.length };
		try {
			const { checkSubmission } = loadedEngine();
			for (const [done, position] of wanted.entries()) {
				if (pauseRequested) return true;
				if (!current() || programId() !== chosen) return false;
				const entry = entries.value.get(position);
				const row = rows.value[position - 1];
				if (!entry || !row) continue;
				const { facts, report } = await checkSubmission(
					row.submission,
					transport,
					{
						toolVersion,
						...clock,
						program: pack,
						answers: answersFor(row.submission),
						previous: entry.facts,
						...(entry.facts.batch ? { batch: entry.facts.batch } : {}),
					},
				);
				if (!current()) return false;
				entries.value = new Map(entries.value).set(position, {
					row: position,
					facts,
					report,
				});
				reading.value = { done: done + 1, total: wanted.length };
			}
			return false;
		} finally {
			reading.value = undefined;
		}
	}

	/**
	 * A program whose rules read the pages was chosen after the rows were read: read the pages of the
	 * rows that lack them, when nothing else is running (a run that is paused or stopped does it when
	 * it goes on). A program chosen again while this reads is dealt with when it is done.
	 */
	async function readForProgram(): Promise<void> {
		const { status } = run.value;
		if (status !== "idle" && status !== "finished") return;
		if (rowsToRead().length === 0) return;
		pauseRequested = false;
		const generation = epoch;
		const current = () => generation === epoch;
		const chosen = programId();
		run.value = { status: "running" };
		try {
			const paused = await readPages(current);
			if (!current()) return;
			run.value = paused ? { status: "paused" } : { status: "finished" };
			if (!paused && programId() !== chosen)
				untracked(() => void readForProgram());
		} catch (error) {
			if (!current()) return;
			run.value = {
				status: "failed",
				message: error instanceof Error ? error.message : String(error),
			};
		}
	}

	// Another program chosen, or the pack of the chosen one arriving or edited: the rows read before
	// need their pages if its rules read them. (Not the first time: nothing has changed.)
	let readFor = programId();
	let readPack = programs.loaded(readFor);
	effect(() => {
		const chosen = options.program?.value ?? "";
		const pack = programs.loaded(chosen);
		if (chosen === readFor && pack === readPack) return;
		readFor = chosen;
		readPack = pack;
		if (pack) untracked(() => void readForProgram());
	});

	async function start(ignoreKnownLimit: boolean): Promise<void> {
		if (run.value.status === "running" || rows.value.length === 0) return;
		pauseRequested = false;
		const generation = epoch;
		const current = () => generation === epoch;
		run.value = { status: "running" };
		try {
			const { runBatch } = await loadEngine();
			const program = await programs.load(programId());
			const result = await runBatch(
				rows.value.map((row) => row.submission),
				transport,
				{
					toolVersion,
					...clock,
					...(program ? { program } : {}),
					resume: [...entries.value.values()],
					skip: keptPositions(),
					ignoreKnownLimit,
					shouldPause: () => pauseRequested || !current(),
					onRow: (entry) => {
						if (current()) {
							entries.value = new Map(entries.value).set(entry.row, entry);
						}
					},
				},
			);
			if (!current()) return;
			entries.value = new Map(
				result.entries.map((entry) => [entry.row, entry]),
			);
			// Rows read before the program's rules asked for the pages have them read when the run is done.
			const pausedInPages =
				!result.stopped && !result.paused && (await readPages(current));
			if (!current()) return;
			run.value = result.stopped
				? { status: "limited", why: result.stopped.why }
				: result.paused || pausedInPages
					? { status: "paused" }
					: { status: "finished" };
		} catch (error) {
			if (!current()) return;
			run.value = {
				status: "failed",
				message: error instanceof Error ? error.message : String(error),
				...(error instanceof EngineLoadError ? { engineMissing: true } : {}),
			};
		}
	}

	function clearResults() {
		epoch += 1;
		entries.value = new Map();
		kept.value = {};
		run.value = { status: "idle" };
	}

	return {
		rows,
		view,
		preview,
		run,
		reading,
		filter,
		sort,
		summaries,
		/** Read pasted or chosen text and show what it holds. Nothing runs and nothing is kept yet. */
		read(text: string): void {
			const result = importRows(text);
			preview.value = result.ok
				? {
						ok: true,
						imported: result.value,
						truncated: result.value.rows.length > maxQueueRows,
					}
				: { ok: false, message: result.message };
		},
		discardPreview(): void {
			preview.value = undefined;
		},
		/** Make the previewed rows the queue, in place of any queue there was. */
		accept(): void {
			const current = preview.value;
			if (!current?.ok) return;
			clearResults();
			rows.value = current.imported.rows.slice(0, maxQueueRows);
			preview.value = undefined;
		},
		/** Check the rows not checked yet, one after another. */
		start: () => start(false),
		/** Stop before the next row; the one being checked finishes. */
		pause(): void {
			pauseRequested = true;
		},
		/** Go on after a pause or a stop at the rate limit. After a stop it asks GitHub again at once: the limit may have reset or been raised. */
		resume: () => start(run.value.status === "limited"),
		/** Check every row again from the start. */
		async restart(): Promise<void> {
			if (run.value.status === "running") return;
			clearResults();
			await start(false);
		},
		/** Empty the queue. A run in progress stops before its next row and writes nothing back. */
		clear(): void {
			clearResults();
			rows.value = [];
			preview.value = undefined;
		},
		/** Open a row in the Check view: with its result when this visit has it, otherwise by checking it. */
		open(row: number): Submission | undefined {
			const position = rows.value.findIndex((one) => one.row === row) + 1;
			const queued = rows.value[position - 1];
			if (!queued) return undefined;
			const entry = entries.value.get(position);
			options.check.show(
				queued.submission,
				entry ? { facts: entry.facts, report: entry.report } : undefined,
			);
			if (!entry) void options.check.run();
			return queued.submission;
		},
		/**
		 * The rows given, each with the report of this visit's check of it when there is one, with the
		 * answers kept so far applied: what the file of comments is written from. A row checked in an
		 * earlier visit has no facts to build a report from, so it has none.
		 */
		commentRows(shown: readonly QueueRowView[]): CommentRow[] {
			const pack = programs.loaded(programId());
			return shown.map(({ row, submission }) => {
				const position = rows.value.findIndex((one) => one.row === row) + 1;
				const entry = entries.value.get(position);
				return entry
					? {
							row,
							submission,
							report: reportOf(entry, answersFor(submission), pack),
						}
					: { row, submission };
			});
		},
		/** About how many GitHub requests the rows not checked yet need. */
		requestsNeeded: computed(() =>
			rows.value.reduce(
				(sum, row, index) =>
					entries.value.has(index + 1) || kept.value[String(row.row)]
						? sum
						: sum + estimateRequests(row.submission, []).api,
				0,
			),
		),
		nextWaiting: (current: number | undefined, direction: 1 | -1) =>
			nextWaitingRow(view.value, current, direction),
	};
}

export type QueueStore = ReturnType<typeof createQueueStore>;
