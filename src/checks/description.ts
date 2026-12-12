import {
	type ClaimResult,
	extractClaims,
	formSet,
	locateClaims,
	type Place,
	type ProjectWords,
	wordsOf,
} from "../analyse/claims.ts";
import { declaredPackages } from "../analyse/dependencies.ts";
import { isIgnoredPath } from "../analyse/tree.ts";
import { countWords, normalise } from "../analyse/words.ts";
import { placeholderDescriptions } from "../catalogue/description-words.ts";
import { descriptionThresholds } from "../catalogue/thresholds.ts";
import type { Facts } from "../model/facts.ts";
import type { Check } from "./context.ts";
import { counted, excerpt } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

const noDescription =
	"No description was given (see FIELD-DESC), so there is nothing to judge.";

function descriptionOf(facts: Facts): string {
	return facts.submission.description?.trim() ?? "";
}

/** Nothing but punctuation, "lorem ipsum", or one of the words people type to get past a form. */
function isPlaceholder(flat: string): boolean {
	return (
		flat === "" ||
		flat.startsWith("lorem ipsum") ||
		placeholderDescriptions.includes(flat)
	);
}

const descClear: Check = ({ facts }) => {
	const text = descriptionOf(facts);
	if (text === "") return { kind: "notApplicable", summary: noDescription };
	const readme = gathered(facts.readme, "The README");
	const { failBelow, passAt, longAbove } = descriptionThresholds;
	const words = countWords(text);
	const flat = normalise(text);
	const evidence = [
		{
			label: "Description",
			value: `${excerpt(text)} (${counted(words, "word")})`,
		},
	];
	if (isPlaceholder(flat)) {
		return {
			kind: "notMet",
			summary:
				"The description is a placeholder, not an explanation of the project.",
			evidence,
		};
	}
	const name = facts.code.ok ? facts.code.value.name : undefined;
	if (name !== undefined && flat === normalise(name)) {
		return {
			kind: "notMet",
			summary: "The description is only the name of the repository.",
			evidence,
		};
	}
	const title = readme.ok ? readme.value.summary.title : undefined;
	if (title !== undefined && flat === normalise(title)) {
		return {
			kind: "notMet",
			summary: "The description is only the title of the README.",
			evidence,
		};
	}
	if (words < failBelow) {
		return {
			kind: "notMet",
			summary: `The description is ${counted(words, "word")}, too short to say what the project is and what it is for (${failBelow} or more are needed).`,
			evidence,
		};
	}
	if (words > longAbove) {
		return {
			kind: "borderline",
			summary: `The description is ${words} words: a brief explanation is what is asked for, not a manual.`,
			evidence,
		};
	}
	if (words < passAt) {
		return {
			kind: "borderline",
			summary: `The description is ${counted(words, "word")}: short, where ${passAt} or more say what the project is and what it is for.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `The description is ${counted(words, "word")}.`,
		evidence,
	};
};

/** `Google login` found nowhere, `track habits` found in full, and the rest in between. */
function verdictOf(found: Record<string, Place[]>): "found" | "partly" | "not" {
	const places = Object.values(found);
	if (places.every((where) => where.length > 0)) return "found";
	return places.some((where) => where.length > 0) ? "partly" : "not";
}

const verdictLabel = {
	found: "found",
	partly: "partly found",
	not: "not found",
} as const;

function claimLine(claim: ClaimResult): string {
	const words = claim.words
		.map((word) => {
			const where = claim.found[word] ?? [];
			return `${word}: ${where.length > 0 ? where.join(", ") : "not found"}`;
		})
		.join("; ");
	return `${verdictLabel[verdictOf(claim.found)]}: "${claim.text}" (${words})`;
}

/** The words of the places a claim can be looked for. A place that could not be read has none. */
function projectWords(facts: Facts): ProjectWords {
	const readme = facts.readme?.ok ? wordsOf(facts.readme.value.text) : [];
	const files = facts.files?.ok ? declaredPackages(facts.files.value) : [];
	const paths = facts.tree?.ok
		? facts.tree.value.entries
				.filter((entry) => !isIgnoredPath(entry.path))
				.flatMap((entry) =>
					wordsOf(entry.path.replace(/([a-z])([A-Z])/g, "$1 $2")),
				)
		: [];
	return {
		README: formSet(readme),
		packages: formSet(files.flatMap(wordsOf)),
		"file names": formSet(paths),
	};
}

const descMatches: Check = ({ facts }) => {
	const text = descriptionOf(facts);
	if (text === "") return { kind: "notApplicable", summary: noDescription };
	const repo = gathered(facts.repo, "The repository");
	if (!repo.ok) return unreadable("The repository", repo);
	const readme = gathered(facts.readme, "The README");
	const tree = gathered(facts.tree, "The list of files");
	if (!readme.ok && !tree.ok) return unreadable("The list of files", tree);
	const files = gathered(facts.files, "The package files");
	const results = locateClaims(extractClaims(text), projectWords(facts));
	const tally = { found: 0, partly: 0, not: 0 };
	for (const result of results) tally[verdictOf(result.found)] += 1;
	const notSearched = [
		...(readme.ok ? [] : ["the README"]),
		...(tree.ok ? [] : ["the file names"]),
		...(files.ok ? [] : ["the packages"]),
	];
	const lines = [
		...(results.length > 0
			? results.map(claimLine)
			: ["The description has no specific claim to look for."]),
		...(notSearched.length > 0
			? [`Not searched (could not be read): ${notSearched.join(", ")}`]
			: []),
	];
	return {
		kind: "needsPerson",
		summary:
			results.length === 0
				? "The description has no specific claim for shipshape to look for. Does the project do what it says?"
				: `The description makes ${counted(results.length, "claim")}: ${tally.found} found in the project, ${tally.partly} partly, ${tally.not} not. Does the project do what the description says?`,
		evidence: [
			{
				label: "The claims and where each appears in the project",
				value: lines.join("\n"),
			},
		],
	};
};

export const descriptionChecks: Record<string, Check> = {
	"DESC-CLEAR": descClear,
	"DESC-MATCHES": descMatches,
};
