// A starting point for the facts of a hand-made (synthetic) test: a submission with every field given,
// nothing read, and no known type. Tests override what they care about.
import { classifyUrl } from "../analyse/classify.ts";
import { summariseReadme } from "../analyse/readme.ts";
import { parseCodeUrl } from "../analyse/url.ts";
import type { Fact, Source, Why } from "../model/fact.ts";
import type { Facts, ReadmeFacts } from "../model/facts.ts";
import type { RepoFacts, TreeFacts } from "../model/github.ts";
import type { Submission } from "../model/submission.ts";
import type { CheckContext } from "./context.ts";

export const fixedNow = new Date("2026-12-12T12:00:00Z");

export const testSource: Source = {
	label: "Test source",
	url: "https://github.com/o/r",
	readAt: fixedNow.toISOString(),
};

/** A fact that was read. */
export function read<T>(value: T): Fact<T> {
	return { ok: true, value, source: testSource };
}

/** A fact that could not be read, with the reason. */
export function failed<T = never>(why: Why): Fact<T> {
	return { ok: false, why, source: testSource };
}

/** A README read from Markdown text, summarised as the gatherer does. */
export function readmeOf(markdown: string): Fact<ReadmeFacts> {
	return read({
		text: markdown,
		truncated: false,
		summary: summariseReadme(markdown),
	});
}

/** A public repository `o/r`; a test changes what it cares about. */
export function repoFacts(overrides: Partial<RepoFacts> = {}): RepoFacts {
	return {
		fullName: "o/r",
		owner: "o",
		name: "r",
		private: false,
		archived: false,
		disabled: false,
		isTemplate: false,
		defaultBranch: "main",
		sizeKb: 10,
		topics: [],
		hasPages: false,
		createdAt: "2026-01-01T00:00:00Z",
		pushedAt: "2026-02-01T00:00:00Z",
		stars: 0,
		htmlUrl: "https://github.com/o/r",
		...overrides,
	};
}

/** A tree of files, from paths; a path ending in `/` is a folder. */
export function treeOf(...paths: string[]): TreeFacts {
	return {
		entries: paths.map((path) => ({
			path: path.replace(/\/$/, ""),
			type: path.endsWith("/") ? "tree" : "blob",
		})),
		truncated: false,
		empty: false,
	};
}

export const fullSubmission: Submission = {
	codeUrl: "https://github.com/o/r",
	playableUrl: "https://o.github.io/r/",
	screenshotUrl: "https://o.github.io/r/shot.png",
	description: "A small tool that does one useful thing.",
};

/**
 * Facts for a synthetic test. Like the real gatherer, it gives every fact the rules need as a fact:
 * here each one is unreadable (a timeout), so a test overrides the facts it cares about. A test that
 * wants a fact left out passes it as `undefined`.
 */
export function factsOf(overrides: Partial<Facts> = {}): Facts {
	const submission = overrides.submission ?? fullSubmission;
	const timeout = failed<never>({ reason: "timeout" });
	return {
		submission,
		code: parseCodeUrl(submission.codeUrl),
		playableLink: classifyUrl(submission.playableUrl),
		repo: timeout,
		tree: timeout,
		files: timeout,
		readme: timeout,
		languages: timeout,
		commits: timeout,
		changes: timeout,
		submodules: timeout,
		// A site that does not answer is a failure the rules decide, not an unreadable fact: these two
		// are unreadable for a reason of the environment, so the default facts decide nothing.
		playable: failed<never>({ reason: "browser-cors" }),
		page: failed<never>({ reason: "browser-cors" }),
		screenshot: failed<never>({ reason: "browser-cors" }),
		types: {
			detected: [],
			chosen: [],
			overridden: false,
			signals: [],
			confidence: "low",
		},
		environment: { transport: "node", hasToken: false },
		gatheredAt: fixedNow.toISOString(),
		...overrides,
	};
}

export function contextOf(overrides: Partial<Facts> = {}): CheckContext {
	return { facts: factsOf(overrides), now: fixedNow };
}
