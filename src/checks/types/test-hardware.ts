// Helpers for the synthetic tests of the hardware rules: facts for a hardware project built from a
// list of paths, a README and the texts of the files the `hardware` fact holds.
import type { Why } from "../../model/fact.ts";
import type { Facts } from "../../model/facts.ts";
import type { FileText, FileTexts } from "../../model/github.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { Check } from "../context.ts";
import {
	factsOf,
	failed,
	fixedNow,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "../test-facts.ts";

export type HardwareCase = {
	paths?: string[];
	/** The README, as Markdown; `null` for a repository with none. */
	readme?: string | null;
	/** Text of a file, or the reason it could not be read. */
	texts?: Record<string, string | Why>;
	/** The `hardware` fact could not be read as a whole. */
	hardwareFailed?: Why;
	more?: Partial<Facts>;
};

function textsOf(texts: Record<string, string | Why>): FileTexts {
	return Object.fromEntries(
		Object.entries(texts).map(([path, text]): [string, FileText] => [
			path,
			typeof text === "string"
				? { ok: true, text, truncated: false }
				: { ok: false, why: text },
		]),
	);
}

export function hardwareFactsOf(input: HardwareCase = {}): Facts {
	const { paths = [], readme = "# Project\n", texts = {}, more = {} } = input;
	return factsOf({
		repo: read(repoFacts()),
		tree: read(treeOf(...paths)),
		readme:
			readme === null ? failed({ reason: "not-found" }) : readmeOf(readme),
		hardware: input.hardwareFailed
			? failed(input.hardwareFailed)
			: read(textsOf(texts)),
		types: {
			detected: ["hardware"],
			chosen: ["hardware"],
			overridden: false,
			signals: [],
			confidence: "high",
		},
		...more,
	});
}

/** Run one rule's check on the facts of a hardware project. */
export function runHardware(
	checks: Record<string, Check>,
	id: string,
	input: HardwareCase = {},
): Outcome {
	const check = checks[id];
	if (!check) throw new Error(`no check for ${id}`);
	return check({ facts: hardwareFactsOf(input), now: fixedNow });
}
