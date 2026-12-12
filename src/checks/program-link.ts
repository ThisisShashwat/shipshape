import { hostMatches } from "../analyse/host.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { Predicate } from "../model/program.ts";

type Of<K extends Predicate["kind"]> = Extract<Predicate, { kind: K }>;

/** The host of the Playable URL, or the outcome of a rule that has nothing to judge. */
function hostOf(facts: Facts): { host: string } | { stop: Outcome } {
	const { host } = facts.playableLink;
	if (host !== "") return { host };
	return {
		stop: {
			kind: "notApplicable",
			summary:
				"The Playable URL is empty or is not a web address, so there is no host to judge (FIELD-PLAY-URL and PLAY-URL-VALID say so).",
		},
	};
}

function evidenceOf(
	host: string,
	hosts: readonly string[],
	facts: Facts,
): Evidence[] {
	return [
		{
			label: "Playable URL host",
			value: host,
			url: facts.submission.playableUrl,
		},
		{ label: "Looked for", value: hosts.join(", ") },
	];
}

export function hostIn({ hosts }: Of<"hostIn">, facts: Facts): Outcome {
	const read = hostOf(facts);
	if ("stop" in read) return read.stop;
	const evidence = evidenceOf(read.host, hosts, facts);
	return hosts.some((pattern) => hostMatches(read.host, pattern))
		? {
				kind: "met",
				summary: `The Playable URL is on ${read.host}.`,
				evidence,
			}
		: {
				kind: "notMet",
				summary: `The Playable URL is on ${read.host}, and the program asks for ${hosts.join(" or ")}.`,
				evidence,
			};
}

export function hostNotIn({ hosts }: Of<"hostNotIn">, facts: Facts): Outcome {
	const read = hostOf(facts);
	if ("stop" in read) return read.stop;
	const evidence = evidenceOf(read.host, hosts, facts);
	return hosts.some((pattern) => hostMatches(read.host, pattern))
		? {
				kind: "notMet",
				summary: `The Playable URL is on ${read.host}, which the program does not allow.`,
				evidence,
			}
		: {
				kind: "met",
				summary: `The Playable URL is on ${read.host}, not one of the hosts the program rules out.`,
				evidence,
			};
}
