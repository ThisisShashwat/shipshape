import type { Verdict } from "../model/outcome.ts";

/** The exit status of `check` for each verdict: 0 ready, 1 needs changes, 2 not eligible, 3 undecided. */
export const verdictExitCodes: Record<Verdict, number> = {
	ready: 0,
	"needs-changes": 1,
	"not-eligible": 2,
	undecided: 3,
};

/** The check could not run: a usage error, no network, or GitHub's limit used up before anything was read. */
export const couldNotRun = 4;
