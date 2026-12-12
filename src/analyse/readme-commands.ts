import {
	notRunCommands,
	runCommands,
	shellLanguages,
} from "../catalogue/readme-words.ts";
import type { ReadmeCodeBlock } from "../model/readme.ts";

const prompt = /^(?:\$|>|%|PS\s[^>]*>|PS>)\s*/;
const comment = /^(?:#|\/\/|REM\s|::)/i;
const assignments = /^(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)+/;
const maxCommands = 10;

/** The lines of a code block that are commands: prompts removed, comments and blank lines dropped. */
function commandLines(text: string): string[] {
	return text
		.split(/\r?\n/)
		.map((line) => line.trim().replace(prompt, "").trim())
		.filter((line) => line !== "" && !comment.test(line));
}

/** One command, without a leading `NAME=value` setting: does it start the project? */
function startsProject(command: string): boolean {
	const bare = command.replace(assignments, "");
	if (notRunCommands.some((pattern) => pattern.test(bare))) return false;
	return runCommands.some((pattern) => pattern.test(bare));
}

/** A line starts the project when any command in it does (`cd app && npm start`). */
function lineStartsProject(line: string): boolean {
	return line.split(/&&|\|\||;/).some((part) => startsProject(part.trim()));
}

/**
 * The command lines in shell code blocks (or blocks with no language) that start the project:
 * `npm start`, `python app.py`, `docker run ...`, `./play.sh`, any program given flags. Installing,
 * copying, cloning and building are not run commands. At most ten, without repeats.
 */
export function findRunCommands(blocks: readonly ReadmeCodeBlock[]): string[] {
	const found = new Set<string>();
	for (const block of blocks) {
		if (block.lang && !shellLanguages.includes(block.lang.toLowerCase())) {
			continue;
		}
		for (const line of commandLines(block.text)) {
			if (lineStartsProject(line)) found.add(line);
		}
	}
	return [...found].slice(0, maxCommands);
}
