import type { Facts } from "../model/facts.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { Predicate, ProgramRule } from "../model/program.ts";
import {
	dependenciesAbsent,
	dependenciesPresent,
	filesAbsent,
	filesPresent,
	sizeAtMostKb,
} from "./program-files.ts";
import { hostIn, hostNotIn } from "./program-link.ts";
import {
	readmeImagesAtLeast,
	readmeMentions,
	readmeSection,
} from "./program-readme.ts";
import { languagesWithin, topicsAtLeast } from "./program-repository.ts";

/**
 * What one predicate of a program's rule finds in the facts. Like a check, it only looks: it never
 * fetches, and it does not know the rule's level.
 */
export function evaluate(predicate: Predicate, facts: Facts): Outcome {
	switch (predicate.kind) {
		case "languagesWithin":
			return languagesWithin(predicate, facts);
		case "filesPresent":
			return filesPresent(predicate, facts);
		case "filesAbsent":
			return filesAbsent(predicate, facts);
		case "dependenciesPresent":
			return dependenciesPresent(predicate, facts);
		case "dependenciesAbsent":
			return dependenciesAbsent(predicate, facts);
		case "sizeAtMostKb":
			return sizeAtMostKb(predicate, facts);
		case "topicsAtLeast":
			return topicsAtLeast(predicate, facts);
		case "hostIn":
			return hostIn(predicate, facts);
		case "hostNotIn":
			return hostNotIn(predicate, facts);
		case "readmeMentions":
			return readmeMentions(predicate, facts);
		case "readmeSection":
			return readmeSection(predicate, facts);
		case "readmeImagesAtLeast":
			return readmeImagesAtLeast(predicate, facts);
	}
}

const sameEvidence = (a: Evidence, b: Evidence) =>
	a.label === b.label && a.value === b.value && a.url === b.url;

/**
 * What a rule finds: its predicate's outcome, except that a predicate that is not met, or that
 * could not judge (a README in another language cannot be searched for English words), while the
 * rule's candidate is met turns into a question for a person (what both found; the question itself
 * is the candidate's `asks`, which the result carries), so a name that does not match is never a
 * failure, and a README the words cannot judge is never a dead end, when something else could be
 * the thing. What the two tests both show (the README's headings) is listed once.
 */
export function decide(rule: ProgramRule, facts: Facts): Outcome {
	const found = evaluate(rule.predicate, facts);
	if (
		(found.kind !== "notMet" && found.kind !== "unavailable") ||
		!rule.candidate
	) {
		return found;
	}
	const other = evaluate(rule.candidate.predicate, facts);
	if (other.kind !== "met") return found;
	return {
		kind: "needsPerson",
		summary: `${found.summary} ${other.summary}`,
		evidence: [
			...found.evidence,
			...other.evidence.filter(
				(item) => !found.evidence.some((seen) => sameEvidence(seen, item)),
			),
		],
	};
}
