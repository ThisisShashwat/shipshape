import type { Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { ReadmeLanguage } from "../model/readme.ts";

const percent = (share: number): string =>
	share < 0.01 ? "under 1 percent" : `${Math.round(share * 100)} percent`;

/** What made the guess, in a phrase a reviewer can check against the README. */
function basis({ script, englishShare, words }: ReadmeLanguage): string {
	return script !== undefined
		? `most of its letters are ${script}, and ${percent(englishShare)} of its ${words} words are common English words (the, and, of, with)`
		: `${percent(englishShare)} of its ${words} words are common English words (the, and, of, with), where English prose has about a fifth`;
}

const why: Why = {
	reason: "unreadable-format",
	detail: "its words are not in English",
};

/**
 * What a rule that looks for English words says about a README that is not in English: nothing
 * about the project, because a section it could not read is not a section that is missing. The
 * outcome is `unavailable` (a person reads it), never a pass, and says what the rule looked for.
 * An English README gives none, and the rule judges it as before. `shown` is the evidence the rule
 * would have given, kept beside the guess.
 */
export function unreadableLanguage(
	language: ReadmeLanguage,
	looked: string,
	readmeLink: { url: string; source: Evidence["source"] },
	shown: Evidence[],
): Outcome | undefined {
	if (language.english) return undefined;
	return {
		kind: "unavailable",
		why,
		summary: `The README does not look like it is in English (${basis(language)}), and this rule looks for English words, so it cannot tell whether the README has ${looked}. Please read the README and decide.`,
		evidence: [
			{
				label: "Language of the README",
				value: `Not English: ${basis(language)}.`,
				...readmeLink,
			},
			{ label: "The rule looked for", value: looked },
			...shown,
		],
	};
}

/**
 * What a rule that looks for English words becomes when it met a README that is not in English: a
 * question for the person who can read it, made from the rule's title (`asks`), with the language
 * message and the evidence kept. Nothing for any other outcome, which the rule's own level decides.
 */
export function languageQuestion(
	title: string,
	outcome: Outcome,
): { outcome: Outcome; asks: string } | undefined {
	if (outcome.kind !== "unavailable" || outcome.why !== why) return undefined;
	return {
		outcome: {
			kind: "needsPerson",
			summary: outcome.summary,
			evidence: outcome.evidence,
		},
		asks: `Reading the README yourself, does the project meet this rule: "${title}"?`,
	};
}

/**
 * `unreadableLanguage` for a rule that takes the README from the facts itself: nothing when no
 * README was read (the rule has its own words for that), and for an English one.
 */
export function unreadableLanguageOf(
	facts: Facts,
	looked: string,
	shown: Evidence[],
): Outcome | undefined {
	const readme = facts.readme;
	if (!readme?.ok) return undefined;
	const { source } = readme;
	return unreadableLanguage(
		readme.value.summary.language,
		looked,
		{ url: source.url, source },
		shown,
	);
}

/**
 * A clause for the text of a question whose rule looked for English words and found none: when the
 * README is not in English that is no reason to say it lacks them.
 */
export function englishNote(facts: Facts): string {
	const readme = facts.readme;
	return readme?.ok && !readme.value.summary.language.english
		? " (The README does not look like it is in English, and this rule looks for English words, so it may be there.)"
		: "";
}
