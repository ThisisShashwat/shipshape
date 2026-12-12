// Tallies the first word of the shell command lines in real READMEs that no run, set-up or
// not-a-run pattern recognises, to see which programs the command readers are missing. Each README
// comes from raw.githubusercontent.com; only the search for repositories has a limit (10 a minute,
// so the script waits between queries). Not part of the test suite.
//
//   node scripts/unknown-commands.ts "<GitHub search query>" ["<another query>" ...]
//
// It prints how many READMEs it read and, for the commonest unrecognised first words, an example
// line and the repository it came from. Most are a project's own program (`pad init`), which the
// check for a project's own command finds; a generic tool (`gradlew.bat`, `pm2 start`) is a missing
// pattern in catalogue/readme-words.ts.

import { summariseReadme } from "../src/analyse/readme.ts";
import { shellCommandLines } from "../src/analyse/readme-commands.ts";
import {
	notRunCommands,
	runCommands,
	setupCommands,
} from "../src/catalogue/readme-words.ts";

type Found = { full_name: string; default_branch: string };

const assignments = /^(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)+/;
const known = [...runCommands, ...notRunCommands, ...setupCommands];
const pauseMs = 7000;
const shown = 90;

async function search(query: string): Promise<Found[]> {
	const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=updated&per_page=30`;
	const response = await fetch(url, {
		headers: { "User-Agent": "shipshape-unknown-commands" },
	});
	if (!response.ok) throw new Error(`search ${response.status} for ${query}`);
	return ((await response.json()) as { items: Found[] }).items;
}

async function readmeOf(found: Found): Promise<string | undefined> {
	const response = await fetch(
		`https://raw.githubusercontent.com/${found.full_name}/${found.default_branch}/README.md`,
	);
	return response.ok ? response.text() : undefined;
}

type Tally = Map<string, { count: number; example: string; repo: string }>;

function tallyUnknown(text: string, repo: string, tally: Tally): void {
	for (const line of shellCommandLines(summariseReadme(text).codeBlocks)) {
		for (const part of line.split(/&&|\|\||;/)) {
			const command = part.trim().replace(assignments, "");
			if (command === "" || known.some((pattern) => pattern.test(command))) {
				continue;
			}
			const word = command.split(/\s+/)[0] ?? "";
			if (!/^[\w./\\-]+$/.test(word) || word.length > 30) continue;
			const entry = tally.get(word);
			if (entry) entry.count += 1;
			else tally.set(word, { count: 1, example: command.slice(0, 80), repo });
		}
	}
}

async function main(): Promise<void> {
	const queries = process.argv.slice(2);
	if (queries.length === 0) {
		throw new Error(
			'usage: node scripts/unknown-commands.ts "<search query>" ...',
		);
	}
	const tally: Tally = new Map();
	let readmes = 0;
	for (const query of queries) {
		for (const found of await search(query)) {
			const text = await readmeOf(found);
			if (text === undefined) continue;
			readmes += 1;
			tallyUnknown(text, found.full_name, tally);
		}
		await new Promise((resolve) => setTimeout(resolve, pauseMs));
	}
	console.log(`${readmes} READMEs`);
	const commonest = [...tally].sort((a, b) => b[1].count - a[1].count);
	for (const [word, { count, example, repo }] of commonest.slice(0, shown)) {
		console.log(
			`${String(count).padStart(3)} ${word.padEnd(18)} ${example}   (${repo})`,
		);
	}
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
