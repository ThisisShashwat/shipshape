import { effect, signal, untracked } from "@preact/signals";
import type { Answers } from "../engine/run.ts";
import type { Transport } from "../fetch/transport.ts";
import type { Facts } from "../model/facts.ts";
import type { Answer } from "../model/outcome.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { type Snapshot, snapshotOf } from "../report/snapshot.ts";
import {
	type CheckForm,
	type CheckState,
	checkProject,
	type DoneState,
	emptyForm,
	formOf,
	submissionKey,
	submissionOf,
	withAnswers,
} from "./check-run.ts";
import { loadedEngine } from "./engine.ts";
import { builtInPrograms, type ProgramSource } from "./programs.ts";
import {
	createPersistence,
	limitProjects,
	maxEarlier,
	mergeAnswers,
	type Persistence,
	type Saved,
} from "./storage.ts";

/**
 * How long GitHub's answers hold: they carry `Cache-Control: max-age=60`, so the browser serves an
 * identical request from its own cache for a minute, and GitHub's cache keeps them as long. A check
 * of the same project begun inside that time reads the answers of the one before (measured: no
 * request leaves the page), so a person who pushed a fix and pressed Check at once can see the old
 * project and think the fix did not work.
 */
export const answerLifetimeMs = 60_000;

export type StoreOptions = {
	now?: () => Date;
	/** Where the form and the answers are kept. Default: nowhere. */
	persistence?: Persistence;
	/** What was kept last time. */
	saved?: Pick<Saved, "form" | "answers"> & Partial<Pick<Saved, "earlier">>;
	/** The id of the program whose rules are checked too (empty: none). A change shows the check on view again with the new program, asking nothing. */
	program?: { readonly value: string };
	/** Where the pack of that program comes from. Default: the built-in packs only. */
	programs?: ProgramSource;
};

/**
 * What the check page shows and changes: the form, how far the check has got, and the answers to
 * the assisted questions. One store is made for the app (and one for each test), so nothing is kept
 * in a module and two apps never share state.
 */
export function createCheckStore(
	transport: Transport,
	options: StoreOptions = {},
) {
	const { now, saved } = options;
	const persistence = options.persistence ?? createPersistence(undefined);
	const form = signal<CheckForm>(saved?.form ?? emptyForm);
	const state = signal<CheckState>({ status: "idle" });
	/** By project key, then by rule id. */
	const answers = signal<Record<string, Answers>>(saved?.answers ?? {});
	/** By project key: the last check of each project, which its next check is compared with. */
	const earlier = signal<Record<string, Snapshot>>(saved?.earlier ?? {});
	/** The check before the one on view and the one on view, when the project had been checked before: what the page says changed. Absent for a first check. */
	const since = signal<{ was: Snapshot; now: Snapshot } | undefined>(undefined);
	const clock = now ? { now } : {};
	const programId = () => options.program?.value ?? "";
	/** The program of a report: the id chosen and where its pack comes from. */
	const programOptions = () => ({
		program: programId(),
		...(options.programs ? { programs: options.programs } : {}),
	});

	/** When the last check of each project began, by project key (this visit only). */
	const startedAt = new Map<string, number>();
	/** Whether the check on view repeats one begun less than a minute before: see `answerLifetimeMs`. */
	const repeated = signal(false);

	/** Note that a check of the project begins now, and whether that repeats one begun a minute ago or less. A clock that fails is the check's own failure to report: it is no repeat here. */
	function noteStart(key: string): void {
		let at: number;
		try {
			at = (now ? now() : new Date()).getTime();
		} catch {
			repeated.value = false;
			return;
		}
		const before = startedAt.get(key);
		repeated.value = before !== undefined && at - before < answerLifetimeMs;
		startedAt.set(key, at);
	}

	/** Check what the form holds now. A check already under way is left to finish. */
	async function run(): Promise<void> {
		if (state.value.status === "running") return;
		noteStart(submissionKey(submissionOf(form.value)));
		persistence.update({ form: form.value });
		const previous = state.value.status === "done" ? state.value : undefined;
		state.value = { status: "running" };
		const checked = await checkProject(form.value, transport, {
			...clock,
			answers: answers.value,
			...programOptions(),
			...(previous === undefined ? {} : { previous }),
		});
		if (checked.status === "done") {
			const was = earlier.value[submissionKey(checked.submission)];
			since.value = was && { was, now: snapshotOf(checked.report) };
			remember(checked);
		} else {
			since.value = undefined;
		}
		state.value = checked;
	}

	/**
	 * Keep what a check found as what the next check of the project is compared with. `at` is the
	 * time of the check: a report judged again with new answers keeps the time of the check it came from.
	 */
	function remember(
		done: DoneState,
		at: string = done.report.generatedAt,
	): void {
		const key = submissionKey(done.submission);
		const others = Object.entries(earlier.value).filter(
			([other]) => other !== key,
		);
		earlier.value = Object.fromEntries(
			[...others, [key, { ...snapshotOf(done.report), at }] as const].slice(
				-maxEarlier,
			),
		);
		persistence.update({ earlier: earlier.value });
	}

	function keep(next: Record<string, Answers>): void {
		answers.value = next;
		persistence.update({ answers: next });
	}

	/** Show the report again with the answers kept for the project on view, asking nothing again. */
	function reapply(): void {
		const current = state.value;
		if (current.status !== "done") return;
		const key = submissionKey(current.submission);
		const again = withAnswers(current, answers.value[key] ?? {}, {
			...clock,
			...programOptions(),
		});
		state.value = again;
		remember(again, earlier.value[key]?.at);
	}

	/**
	 * A program whose rules read what the check did not (the HTML pages) was chosen after the check:
	 * carry the check on, keeping everything it read, and read only that. The report comes back with
	 * the answers kept and the program's rules judged on the pages. A program chosen again while this
	 * reads is dealt with when it is done.
	 */
	async function readForProgram(): Promise<void> {
		const current = state.value;
		const pack = (options.programs ?? builtInPrograms).loaded(programId());
		if (current.status !== "done" || !pack) return;
		if (!loadedEngine().lacksProgramFacts(current.facts, pack)) return;
		const chosen = programId();
		state.value = { status: "running" };
		const checked = await checkProject(formOf(current.submission), transport, {
			...clock,
			answers: answers.value,
			...programOptions(),
			previous: current,
			continuing: true,
		});
		if (checked.status === "done") {
			remember(checked, earlier.value[submissionKey(checked.submission)]?.at);
		}
		state.value = checked;
		if (programId() !== chosen) untracked(judgeForProgram);
	}

	/** The check on view with the program now chosen: judged again from what was read, and carried on when the program's rules read more. */
	function judgeForProgram(): void {
		reapply();
		void readForProgram();
	}

	// Another program, or none, or the chosen pack of the person's own edited: the same facts, judged
	// again. Most programs' rules need nothing more than what was read, so this asks no site anything;
	// one that reads the HTML pages has them read now (`readForProgram`). (Not the first time: nothing
	// has changed.) Reading the pack here is what makes an edit of it, which replaces the pack, run
	// this again.
	let shownFor = programId();
	let shownPack = options.programs?.loaded(shownFor);
	effect(() => {
		const chosen = options.program?.value ?? "";
		const pack = options.programs?.loaded(chosen);
		if (chosen === shownFor && pack === shownPack) return;
		shownFor = chosen;
		shownPack = pack;
		untracked(judgeForProgram);
	});

	return {
		form,
		state,
		answers,
		repeated,
		since,
		run,
		/** Answer one question of the finished check (or take the answer back with `undefined`). */
		answer(ruleId: string, answer: Answer | undefined): void {
			const current = state.value;
			if (current.status !== "done") return;
			const key = submissionKey(current.submission);
			const mine = { ...answers.value[key] };
			if (answer === undefined) delete mine[ruleId];
			else mine[ruleId] = answer;
			const others = Object.fromEntries(
				Object.entries(answers.value).filter(([other]) => other !== key),
			);
			keep(
				limitProjects(
					Object.keys(mine).length > 0 ? { ...others, [key]: mine } : others,
				),
			);
			reapply();
		},
		/**
		 * Show a result that is already known (a queue row's), with the answers kept for it and with
		 * nothing asked again, and put its submission in the form. With no result it only fills the form.
		 */
		show(
			submission: Submission,
			known?: { facts: Facts; report: Report },
		): void {
			form.value = formOf(submission);
			repeated.value = false;
			since.value = undefined;
			if (!known) return;
			const mine = answers.value[submissionKey(submission)] ?? {};
			state.value = withAnswers(
				{ status: "done", submission, ...known },
				mine,
				{
					...clock,
					...programOptions(),
				},
			);
			void readForProgram();
		},
		/**
		 * Put a form from a link in the page and check nothing: the form is what the link holds and
		 * nothing of the earlier one, a report of another project is taken off, and a check under way
		 * is left to finish.
		 */
		fill(linked: CheckForm): void {
			form.value = linked;
			if (state.value.status !== "running") {
				state.value = { status: "idle" };
				since.value = undefined;
			}
		},
		/** Add answers from an export; they win over the ones already kept. */
		importAnswers(imported: Record<string, Answers>): void {
			keep(mergeAnswers(answers.value, imported));
			reapply();
		},
		/** Back to a blank page, for "clear everything". Storage is cleared by the caller. */
		reset(): void {
			form.value = emptyForm;
			state.value = { status: "idle" };
			answers.value = {};
			earlier.value = {};
			since.value = undefined;
			startedAt.clear();
			repeated.value = false;
		},
	};
}

export type CheckStore = ReturnType<typeof createCheckStore>;
