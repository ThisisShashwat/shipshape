// A starting point for the facts of a hand-made (synthetic) test: a submission with every field given,
// nothing read, and no known type. Tests override what they care about.
import { classifyUrl } from "../analyse/classify.ts";
import { parseCodeUrl } from "../analyse/url.ts";
import type { Facts } from "../model/facts.ts";
import type { Submission } from "../model/submission.ts";
import type { CheckContext } from "./context.ts";

export const fixedNow = new Date("2026-12-12T12:00:00Z");

export const fullSubmission: Submission = {
	codeUrl: "https://github.com/o/r",
	playableUrl: "https://o.github.io/r/",
	screenshotUrl: "https://o.github.io/r/shot.png",
	description: "A small tool that does one useful thing.",
};

export function factsOf(overrides: Partial<Facts> = {}): Facts {
	const submission = overrides.submission ?? fullSubmission;
	return {
		submission,
		code: parseCodeUrl(submission.codeUrl),
		playableLink: classifyUrl(submission.playableUrl),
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
