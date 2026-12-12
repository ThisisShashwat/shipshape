import type { Facts } from "../model/facts.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { Predicate } from "../model/program.ts";
import { listed, percent } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

type Of<K extends Predicate["kind"]> = Extract<Predicate, { kind: K }>;

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The languages GitHub names, with the share of the code's bytes each has, the largest first. */
function shares(
	bytesByLanguage: Record<string, number>,
): { name: string; share: number }[] {
	const total = Object.values(bytesByLanguage).reduce(
		(sum, bytes) => sum + bytes,
		0,
	);
	if (total === 0) return [];
	return Object.entries(bytesByLanguage)
		.map(([name, bytes]) => ({ name, share: bytes / total }))
		.sort((a, b) => b.share - a.share);
}

const named = (found: { name: string; share: number }[]): string =>
	found.map(({ name, share }) => `${name} ${percent(share)}`).join(", ");

export function languagesWithin(
	{ allowed, minShare }: Of<"languagesWithin">,
	facts: Facts,
): Outcome {
	const languages = gathered(facts.languages, "The languages");
	if (!languages.ok) return unreadable("The languages", languages);
	const found = shares(languages.value);
	const evidence: Evidence[] = [
		{
			label: "Languages",
			value: named(found) || "none named",
			url: languages.source.url,
			source: languages.source,
		},
		{ label: "The program allows", value: allowed.join(", ") },
	];
	if (found.length === 0) {
		return {
			kind: "borderline",
			summary:
				"GitHub names no language for the repository, so shipshape cannot tell what it is written in.",
			evidence,
		};
	}
	const counted = found.filter(({ share }) => share >= minShare);
	const outside = counted.filter(
		({ name }) => !allowed.some((language) => sameName(language, name)),
	);
	if (outside.length > 0) {
		return {
			kind: "notMet",
			summary: `Part of the code is in a language the program does not allow: ${named(outside)}.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `The code is in ${listed(counted.map(({ name }) => name))}, all of them allowed by the program.`,
		evidence,
	};
}

export function topicsAtLeast(
	{ count }: Of<"topicsAtLeast">,
	facts: Facts,
): Outcome {
	const repo = gathered(facts.repo, "The repository");
	if (!repo.ok) return unreadable("The repository", repo);
	const { topics } = repo.value;
	const evidence: Evidence[] = [
		{
			label: "Topics",
			value: listed(topics, 10),
			url: repo.value.htmlUrl,
			source: repo.source,
		},
	];
	return topics.length >= count
		? {
				kind: "met",
				summary: `The repository has ${topics.length === 1 ? "a topic" : `${topics.length} topics`}: ${listed(topics, 5)}.`,
				evidence,
			}
		: {
				kind: "notMet",
				summary:
					topics.length === 0
						? "The repository has no topics."
						: `The repository has ${topics.length} of the ${count} topics the program asks for.`,
				evidence,
			};
}
