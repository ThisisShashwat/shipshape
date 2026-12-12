// Test helpers (synthetic): the Playable URL facts of a hand-made check, next to `test-facts.ts`.
import { classifyUrl } from "../analyse/classify.ts";
import type { Facts } from "../model/facts.ts";
import type { PageFacts, ProbeFacts, Timing } from "../model/playable.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { Check, CheckContext } from "./context.ts";
import { contextOf, fullSubmission, read } from "./test-facts.ts";

/** A probe that read a normal page, with the given overrides. */
export function probeOf(
	more: Partial<Extract<ProbeFacts, { readable: true }>> = {},
): ProbeFacts {
	return {
		readable: true,
		url: "https://o.github.io/r/",
		status: 200,
		contentType: "text/html; charset=utf-8",
		redirects: [],
		timing: { firstByteMs: 300, totalMs: 350 },
		headers: { server: "GitHub.com" },
		...more,
	};
}

export const secondsTo = (seconds: number): Timing => ({
	firstByteMs: seconds * 1000,
	totalMs: seconds * 1000 + 50,
});

/** A page with nothing special on it, with the given overrides. */
export function pageOf(more: Partial<PageFacts> = {}): PageFacts {
	return {
		url: "https://o.github.io/r/",
		status: 200,
		contentType: "text/html; charset=utf-8",
		html: true,
		truncated: false,
		title: "A page",
		links: [],
		iframes: [],
		forms: [],
		passwordFields: 0,
		text: "A page",
		protection: [],
		...more,
	};
}

/**
 * The context of a Playable URL check: the link, the project types, and the facts the test gives.
 * The submission's other fields are the ordinary ones of `fullSubmission`.
 */
export function playContext(
	playableUrl: string,
	types: ProjectType[] = [],
	more: Partial<Facts> = {},
): CheckContext {
	return contextOf({
		submission: { ...fullSubmission, playableUrl },
		playableLink: classifyUrl(playableUrl),
		types: {
			detected: types,
			chosen: types,
			overridden: false,
			signals: [],
			confidence: "high",
		},
		...more,
	});
}

/** Run one check of a record on a Playable URL. */
export function runCheck(
	checks: Record<string, Check>,
	id: string,
	playableUrl: string,
	types: ProjectType[] = [],
	more: Partial<Facts> = {},
) {
	const check = checks[id];
	if (!check) throw new Error(`no check ${id}`);
	return check(playContext(playableUrl, types, more));
}

export const withProbe = (probe: ProbeFacts) => ({ playable: read(probe) });
