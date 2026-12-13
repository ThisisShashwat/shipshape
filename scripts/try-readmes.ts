// Runs the README rules on the READMEs of real public repositories, to see where a rule reads a
// real README wrongly. Each README comes from raw.githubusercontent.com, which does not count
// against the GitHub API limit; only the search for repositories does (and has a limit of its own).
// Not part of the test suite.
//
//   node scripts/try-readmes.ts "<GitHub search query>" [count] [type[,type]]
//
// For example, the README rules on twenty Python projects, judged as command line tools (a type
// that needs set-up steps, so a missing step fails instead of warning):
//
//   node scripts/try-readmes.ts "topic:hackclub language:Python" 20 cli
//
// The project's `package.json` and `requirements.txt` come from the same raw address (no quota), so
// `README-TECH` knows the packages a README could name; the tree is empty and no other file is read.
//
// It prints one line for each README with the result of the rules that read only the README, and
// under it the sentence of every result that is not met, so a wrong reading shows up as a finding
// that the README does not deserve. Read the README (the last section of the line gives its
// address) before believing either side.
import type { Check } from "../src/checks/context.ts";
import { readmeChecks } from "../src/checks/readme.ts";
import { readmeHowtoChecks } from "../src/checks/readme-howto.ts";
import {
	factsOf,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "../src/checks/test-facts.ts";
import type { FileTexts } from "../src/model/github.ts";
import type { ProjectType } from "../src/model/project-type.ts";
import { projectTypes } from "../src/model/project-type.ts";

type Found = {
	full_name: string;
	name: string;
	owner: { login: string };
	language: string | null;
	default_branch: string;
	html_url: string;
	topics?: string[];
	size: number;
	created_at: string;
	pushed_at: string;
	stargazers_count: number;
};

const rules = [
	"README-WHAT",
	"README-SUBSTANCE",
	"README-SETUP",
	"README-RUN",
	"README-TECH",
	"README-NOT-TEMPLATE",
];

const marks: Record<string, string> = {
	met: "ok",
	notMet: "NO",
	borderline: "~",
	notApplicable: "na",
	needsPerson: "?",
	unavailable: "x",
};

const checks: Record<string, Check> = { ...readmeChecks, ...readmeHowtoChecks };

async function search(query: string, count: string): Promise<Found[]> {
	const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=updated&per_page=${count}`;
	const response = await fetch(url, {
		headers: {
			"User-Agent": "shipshape-try-readmes",
			Accept: "application/vnd.github+json",
		},
	});
	if (!response.ok) throw new Error(`search: ${response.status}`);
	return ((await response.json()) as { items?: Found[] }).items ?? [];
}

async function readmeOfRepo(found: Found): Promise<string | undefined> {
	for (const ref of [found.default_branch, "main", "master"]) {
		const response = await fetch(
			`https://raw.githubusercontent.com/${found.full_name}/${ref}/README.md`,
			{ headers: { "User-Agent": "shipshape-try-readmes" } },
		);
		if (response.ok) return response.text();
	}
	return undefined;
}

/** The package manifests a README's technology names are judged against, from the same raw address as the README. */
async function manifestsOf(found: Found): Promise<FileTexts> {
	const texts: FileTexts = {};
	for (const path of ["package.json", "requirements.txt"]) {
		const response = await fetch(
			`https://raw.githubusercontent.com/${found.full_name}/${found.default_branch}/${path}`,
			{ headers: { "User-Agent": "shipshape-try-readmes" } },
		);
		if (response.ok) {
			texts[path] = {
				ok: true,
				text: await response.text(),
				truncated: false,
			};
		}
	}
	return texts;
}

function typesFrom(text: string | undefined): ProjectType[] {
	const named = (text ?? "").split(",").filter(Boolean);
	const unknown = named.filter(
		(name) => !(projectTypes as readonly string[]).includes(name),
	);
	if (unknown.length > 0) {
		throw new Error(`not a project type: ${unknown.join(", ")}`);
	}
	return named as ProjectType[];
}

/** The first lines of a README that talk about a stack, so a README-TECH finding can be read against what the README says. */
function stackLines(text: string): string[] {
	return text
		.split("\n")
		.filter((line) =>
			/\b(uses?|using|tech(nology)? stack|stack|(node|next|react|vue|nuxt|express|nest)js|sveltekit)\b/i.test(
				line,
			),
		)
		.slice(0, 2)
		.map((line) => `      says: ${line.trim().slice(0, 140)}`);
}

function judge(
	found: Found,
	text: string,
	types: ProjectType[],
	files: FileTexts,
): string[] {
	const facts = factsOf({
		types: {
			detected: types,
			chosen: types,
			overridden: true,
			signals: [],
			confidence: "high",
		},
		readme: readmeOf(text),
		tree: read(treeOf()),
		files: read(files),
		languages: read(found.language ? { [found.language]: 100 } : {}),
		repo: read(
			repoFacts({
				fullName: found.full_name,
				owner: found.owner.login,
				name: found.name,
				defaultBranch: found.default_branch,
				htmlUrl: found.html_url,
				topics: found.topics ?? [],
				sizeKb: found.size,
				createdAt: found.created_at,
				pushedAt: found.pushed_at,
				stars: found.stargazers_count,
			}),
		),
	});
	const line: string[] = [];
	const notes: string[] = [];
	for (const id of rules) {
		const check = checks[id];
		if (check === undefined) continue;
		const outcome = check({ facts, now: new Date() });
		line.push(
			`${id.replace("README-", "")}:${marks[outcome.kind] ?? outcome.kind}`,
		);
		if (outcome.kind === "notMet" || outcome.kind === "borderline") {
			notes.push(`    ${id}: ${outcome.summary.slice(0, 200)}`);
			if (id === "README-TECH") notes.push(...stackLines(text));
		}
	}
	return [
		`${found.full_name} (${found.language ?? "?"}, ${text.length} chars): ${line.join("  ")}`,
		...notes,
	];
}

async function main(): Promise<void> {
	const [query, count = "20", typeText] = process.argv.slice(2);
	if (query === undefined) {
		throw new Error(
			'usage: node scripts/try-readmes.ts "<search query>" [count] [type[,type]]',
		);
	}
	const types = typesFrom(typeText);
	const repositories = await search(query, count);
	console.log(`${repositories.length} repositories`);
	for (const found of repositories) {
		const text = await readmeOfRepo(found);
		if (text === undefined) {
			console.log(`${found.full_name}: no README.md`);
			continue;
		}
		for (const line of judge(found, text, types, await manifestsOf(found))) {
			console.log(line);
		}
	}
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
