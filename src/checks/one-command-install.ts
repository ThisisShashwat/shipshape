import { shellLanguages } from "../catalogue/readme-words.ts";
import {
	cloneFirst,
	needsNoClone,
	oneCommandInstalls,
} from "../catalogue/self-hosted-words.ts";
import type { Facts } from "../model/facts.ts";
import { readmeOf } from "./readme-text.ts";

/** The command of a code-block line: its prompt and `sudo` taken off. */
const commandOf = (line: string): string =>
	line
		.trim()
		.replace(/^\$\s*/, "")
		.replace(/^sudo\s+/, "");

export type Install = {
	/** The first one-command install of the README's shell blocks. */
	found?: string;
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
	return {
		...(found === undefined ? {} : { found }),
		clones,
		...(readme.missing === undefined ? {} : { note: readme.missing }),
	};
}
