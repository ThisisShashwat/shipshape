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
import { isLanguageLimit } from "./readme-language.ts";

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

/** What a rule finds, and the question a person is asked when that is `needsPerson` (the result carries it). */
export type Decision = { outcome: Outcome; asks?: string };

/** The question for a README that the rule's English words cannot judge: the rule, in its own title, for the reader to check against the README. */
const titled = (rule: ProgramRule): string =>
	`Reading the README yourself, does the project meet this rule: "${rule.title}"?`;

/**
 * What a rule finds: its predicate's outcome, except that a predicate that is not met, or that
 * could not judge (a README in another language cannot be searched for English words), while the
 * rule's candidate is met turns into a question for a person (what both found, and the candidate's
 * `asks`), so a name that does not match is never a failure when something else could be the thing.
 * A README the words cannot judge and the candidate cannot help with is a question too, made from
 * the rule's title: a reviewer who can read it must always be able to say so.
 */
export function decide(rule: ProgramRule, facts: Facts): Decision {
	const found = evaluate(rule.predicate, facts);
	if (found.kind !== "notMet" && found.kind !== "unavailable") {
		return { outcome: found };
	}
	const other = rule.candidate && evaluate(rule.candidate.predicate, facts);
	if (rule.candidate && other?.kind === "met") {
		return {
			outcome: {
				kind: "needsPerson",
				summary: `${found.summary} ${other.summary}`,
				evidence: [
					...found.evidence,
					...other.evidence.filter(
						(item) => !found.evidence.some((seen) => sameEvidence(seen, item)),
					),
				],
			},
			asks: rule.candidate.asks,
		};
	}
	if (!isLanguageLimit(found)) return { outcome: found };
	return {
		outcome: {
			kind: "needsPerson",
			summary: found.summary,
			evidence: found.evidence,
		},
		asks: titled(rule),
	};
}
