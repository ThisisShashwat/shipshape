import type { WebUrl } from "../analyse/url.ts";
import { parseCodeUrl, parseWebUrl } from "../analyse/url.ts";
import type { WebUrlProblem } from "../model/code-url.ts";
import type { Facts } from "../model/facts.ts";
import type { Outcome } from "../model/outcome.ts";
import type { UrlClass } from "../model/url.ts";

/** The Playable URL as the rules meet it: not given, not a web link, or a web link with what its address shows. */
export type PlayableTarget =
	| { kind: "empty" }
	| {
			kind: "invalid";
			problem: WebUrlProblem;
			text: string;
			suggestion?: string;
	  }
	| { kind: "web"; web: WebUrl; link: UrlClass };

export function playableTarget(facts: Facts): PlayableTarget {
	const text = facts.submission.playableUrl.trim();
	const parsed = parseWebUrl(text);
	if (parsed.ok)
		return { kind: "web", web: parsed.value, link: facts.playableLink };
	if (parsed.problem === "empty") return { kind: "empty" };
	return {
		kind: "invalid",
		problem: parsed.problem,
		text,
		...(parsed.suggestion === undefined
			? {}
			: { suggestion: parsed.suggestion }),
	};
}

/**
 * What a rule says when there is no web link to judge. FIELD-PLAY-URL reports a missing link and
 * PLAY-URL-VALID one that is not a web link, each once, so the rules that read the link step aside.
 */
export function stepAside(
	target: Exclude<PlayableTarget, { kind: "web" }>,
): Outcome {
	return target.kind === "empty"
		? {
				kind: "notApplicable",
				summary: "No Playable URL was given (FIELD-PLAY-URL says so).",
			}
		: {
				kind: "notApplicable",
				summary: "The Playable URL is not a web link (PLAY-URL-VALID says so).",
			};
}

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Is the link a page of the project's own repository (the Code URL's)? The link is read with the
 * Code URL's own parser, so `github.com/O/R/`, `.../R.git` and a `/tree/` page all count. A releases
 * page of the same repository does not: it is a way to download the project, and
 * PLAY-NOT-SOURCE-RELEASE judges it.
 */
export function isOwnRepository(facts: Facts, web: WebUrl): boolean {
	if (facts.playableLink.kind !== "repo") return false;
	const link = parseCodeUrl(web.url.href);
	if (!link.ok || !facts.code.ok) return false;
	const mine = facts.code.value;
	return (
		link.value.provider === mine.provider &&
		sameName(link.value.owner, mine.owner) &&
		sameName(link.value.name, mine.name)
	);
}
