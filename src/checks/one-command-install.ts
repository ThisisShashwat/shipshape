import { shellLanguages } from "../catalogue/readme-words.ts";
import {
	cloneFirst,
	needsNoClone,
	oneCommandInstalls,
} from "../catalogue/self-hosted-words.ts";
import type { Facts } from "../model/facts.ts";
import { addOnInstall, hacsInstall } from "./home-assistant-install.ts";
import { readmeOf } from "./readme-text.ts";

/** The command of a code-block line: its prompt and `sudo` taken off. */
const commandOf = (line: string): string =>
	line
		.trim()
		.replace(/^\$\s*/, "")
		.replace(/^sudo\s+/, "");

export type Install = {
	/** The first one-command install of the README's shell blocks, or how it installs a Home Assistant add-on or an integration (`kind`). */
	found?: string;
	/** `add-on` or `hacs` when `found` is how Home Assistant installs it, from its add-on store or through HACS: no command, so no clone to be first. */
	kind?: "add-on" | "hacs";
	/** Some block clones the code first. */
	clones: boolean;
	/** Why the README could not be read, when it could not. */
	note?: string;
};

/**
 * What the README's shell blocks offer: the first one-command install, and whether some block
 * clones the code first. A `docker run` or `docker compose up` in a block that clones first is not
 * a one-command install: the image or the compose file is the repository's own.
 */
export function readInstall(facts: Facts): Install {
	const readme = readmeOf(facts);
	const blocks = (readme.summary?.codeBlocks ?? []).filter(
		(block) => block.lang === undefined || shellLanguages.includes(block.lang),
	);
	let found: string | undefined;
	let clones = false;
	for (const block of blocks) {
		const lines = block.text.split(/\r?\n/).map(commandOf).filter(Boolean);
		const blockClones = lines.some((line) => cloneFirst.test(line));
		clones ||= blockClones;
		found ??= lines.find(
			(line) =>
				oneCommandInstalls.some((pattern) => pattern.test(line)) &&
				!(blockClones && needsNoClone.some((pattern) => pattern.test(line))),
		);
	}
	const tree = facts.tree?.ok ? facts.tree.value : undefined;
	const addOn =
		found === undefined
			? addOnInstall(tree, readme.summary, readme.text)
			: undefined;
	const hacs =
		found === undefined && addOn === undefined
			? hacsInstall(tree, readme.summary, readme.text)
			: undefined;
	return {
		...(found === undefined ? {} : { found }),
		...(addOn === undefined ? {} : { found: addOn, kind: "add-on" as const }),
		...(hacs === undefined ? {} : { found: hacs, kind: "hacs" as const }),
		clones,
		...(readme.missing === undefined ? {} : { note: readme.missing }),
	};
}
