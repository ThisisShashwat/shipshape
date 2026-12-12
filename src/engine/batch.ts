import { normaliseCodeKey } from "../analyse/url.ts";
import type { Transport } from "../fetch/transport.ts";
import type { BatchFacts } from "../model/batch.ts";
import type { Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { Report } from "../model/report.ts";
import type { Submission } from "../model/submission.ts";
import { type CheckOptions, checkSubmission } from "./check.ts";
import { estimateRequests } from "./estimate.ts";

/** One row of a batch, once it has been checked. The facts are kept so that answers can be applied with no new request. */
export type BatchEntry = {
	/** Counting from 1. */
	row: number;
	facts: Facts;
	report: Report;
};

export type BatchOptions = Omit<CheckOptions, "batch"> & {
	/** Rows done by an earlier run that stopped: they are kept as they are and not read again. */
	resume?: readonly BatchEntry[];
	/**
	 * Rows an earlier run did that were kept somewhere else (in files, by number): they are not read
	 * again and not returned, but they still count when rows are compared for a shared repository.
	 */
	skip?: readonly number[];
	/** Called after each row is done, for a progress display. */
	onRow?: (entry: BatchEntry, rows: number) => void;
	/** Asked before each row: when it says true the run stops there, and `paused` names the row that comes next. */
	shouldPause?: () => boolean;
	/**
	 * Read the first row of this run even if the last row's facts say too little of GitHub's limit is
	 * left: the limit may have been raised since (a token was added). A row that really runs into
	 * the limit still stops the run.
	 */
	ignoreKnownLimit?: boolean;
};

export type BatchResult = {
	/** The rows that are done, in order, those of an earlier run included. */
	entries: BatchEntry[];
	/** Set when the run ended before the last row: the next row to read and why. Give `entries` back as `resume` to go on. */
	stopped?: { row: number; why: Why };
	/** Set when `shouldPause` ended the run before the row that comes next. Give `entries` back as `resume` to go on. */
	paused?: { row: number };
};

/**
 * Where each row sits in the batch and which other rows name the same repository. Two Code URLs are
 * the same repository when `normaliseCodeKey` makes them equal (case, `.git`, a trailing slash,
 * `www.`, a path inside the repository). A row with no Code URL shares nothing.
 */
export function batchPositions(
	submissions: readonly Submission[],
): BatchFacts[] {
	const keys = submissions.map((submission) =>
		submission.codeUrl.trim() === ""
			? undefined
			: normaliseCodeKey(submission.codeUrl),
	);
	return keys.map((key, index) => ({
		row: index + 1,
		rows: submissions.length,
		sharedWith:
			key === undefined
				? []
				: keys.flatMap((other, at) =>
						at !== index && other === key ? [at + 1] : [],
					),
	}));
}

/** GitHub's own rate limit reported in a fact. Another service's limit (a package registry's) is its own business. */
export function githubRateLimit(facts: Facts): Why | undefined {
	for (const value of Object.values(facts)) {
		if (typeof value !== "object" || value === null) continue;
		const fact = value as { ok?: unknown; why?: Why };
		if (
			fact.ok === false &&
			fact.why?.reason === "rate-limited" &&
			fact.why.service === undefined
		) {
			return fact.why;
		}
	}
	return undefined;
}

/** The limit still in force that leaves too little for another row, as a reason to stop before reading it. */
function tooLittleLeft(
	facts: Facts | undefined,
	next: Submission,
	now: Date,
): Why | undefined {
	const limit = facts?.rateLimit;
	if (!limit || new Date(limit.resetAt) <= now) return undefined;
	const needed = estimateRequests(next, []).api;
	return limit.remaining < needed
		? { reason: "rate-limited", resetAt: limit.resetAt }
		: undefined;
}

/** The rows by their number: rows resumed from an earlier run need not be a prefix of the batch. */
const inOrder = (entries: readonly BatchEntry[]): BatchEntry[] =>
	[...entries].sort((a, b) => a.row - b.row);

/**
 * Check many submissions one after another, sharing one transport and so one rate-limit state. A
 * Code URL that two rows share is found first (`DUP-SHARED-URL` reads it from each row's facts).
 * When GitHub's limit would not cover the next row, or a row runs into it, the run stops cleanly
 * before that row and says when the limit resets; a row that ran into the limit is not kept,
 * because some of its facts are missing. The rows done are the way back in: pass them as `resume`.
 */
export async function runBatch(
	submissions: readonly Submission[],
	transport: Transport,
	options: BatchOptions,
): Promise<BatchResult> {
	const {
		resume = [],
		skip = [],
		onRow,
		shouldPause,
		ignoreKnownLimit = false,
		...checkOptions
	} = options;
	const now = checkOptions.now ?? (() => new Date());
	const positions = batchPositions(submissions);
	const entries: BatchEntry[] = [...resume];
	let firstRead = true;
	for (const [index, submission] of submissions.entries()) {
		const row = index + 1;
		if (skip.includes(row) || entries.some((entry) => entry.row === row)) {
			continue;
		}
		if (shouldPause?.()) return { entries: inOrder(entries), paused: { row } };
		const before =
			ignoreKnownLimit && firstRead
				? undefined
				: tooLittleLeft(entries.at(-1)?.facts, submission, now());
		firstRead = false;
		if (before)
			return { entries: inOrder(entries), stopped: { row, why: before } };
		const { facts, report } = await checkSubmission(submission, transport, {
			...checkOptions,
			...(positions[index] ? { batch: positions[index] } : {}),
		});
		const hit = githubRateLimit(facts);
		if (hit) return { entries: inOrder(entries), stopped: { row, why: hit } };
		const entry = { row, facts, report };
		entries.push(entry);
		onRow?.(entry, submissions.length);
	}
	return { entries: inOrder(entries) };
}
