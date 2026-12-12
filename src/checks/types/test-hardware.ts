// Helpers for the synthetic tests of the hardware rules: facts for a hardware project built from a
// list of paths, a README and the texts of the files the `hardware` fact holds.
import { toBase64 } from "../../analyse/base64.ts";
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
	/** Text of a file, the bytes of a spreadsheet (kept as base64 text, as the gatherer does), or the reason it could not be read. */
	texts?: Record<string, string | Why | { spreadsheet: Uint8Array }>;
	/** The `hardware` fact could not be read as a whole. */
	hardwareFailed?: Why;
	more?: Partial<Facts>;
};

function fileTextOf(
	text: string | Why | { spreadsheet: Uint8Array },
): FileText {
	if (typeof text === "string") return { ok: true, text, truncated: false };
	if ("spreadsheet" in text) {
		return {
			ok: true,
			text: toBase64(text.spreadsheet),
			truncated: false,
			encoding: "base64",
		};
	}
	return { ok: false, why: text };
}

function textsOf(texts: NonNullable<HardwareCase["texts"]>): FileTexts {
	return Object.fromEntries(
		Object.entries(texts).map(([path, text]): [string, FileText] => [
			path,
			fileTextOf(text),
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
