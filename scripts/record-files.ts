// Adds more recordings to a fixture that is already recorded.
//
//   node scripts/record-files.ts owner/repo [path]... [--submodule other/repo]...
//
// A path is a raw file (a package manifest, `.gitmodules`, a bill of materials) read from
// raw.githubusercontent.com at the repository's default branch (read from the recorded
// 01-repo.json), so it uses no GitHub API requests; it is written as 10-raw-<path>.json. A
// `--submodule other/repo` is the GitHub API record of a repository the fixture's `.gitmodules`
// names (one API request), written as 11-submodule-<owner>__<repo>.json: it is public metadata only,
// kept so that the submodule check can see that the repository is public. Every recording is
// added to index.json; an address that is already recorded is refused, and nothing is overwritten.
// Files over 20,000 characters are refused unless `--max-chars N` raises the limit (a KiCad
// schematic is larger). Not part of the test suite.
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { FixtureIndex, Recorded } from "../src/fetch/fixture.ts";
import { rawUrl, repoUrl } from "../src/fetch/github-urls.ts";
import { nodeTransport } from "../src/fetch/node.ts";

const sizeLimit = 20_000;
const transport = nodeTransport({ token: process.env.GITHUB_TOKEN });

async function readJson<T>(file: string): Promise<T> {
	return JSON.parse(await readFile(file, "utf8")) as T;
}

/** Ask for one address and write the answer as a recording; refuse what is already there. */
async function record(
	folder: string,
	index: FixtureIndex,
	url: string,
	name: string,
	accept: string,
	limit: number,
): Promise<void> {
	if (index[url] !== undefined || existsSync(join(folder, name))) {
		throw new Error(`${url} is already recorded`);
	}
	const result = await transport.get(url, { headers: { accept } });
	if (!result.readable) {
		throw new Error(`${url}: ${JSON.stringify(result.why)}`);
	}
	if (result.status !== 200) throw new Error(`${url}: status ${result.status}`);
	if (result.body.length > limit) {
		throw new Error(`${url}: ${result.body.length} characters, over ${limit}`);
	}
	const recorded: Recorded = {
		url,
		status: result.status,
		headers: {
			"content-type": result.headers["content-type"] ?? accept,
			...Object.fromEntries(
				Object.entries(result.headers).filter(([key]) =>
					key.startsWith("x-ratelimit-"),
				),
			),
		},
		body: result.body,
	};
	await writeFile(
		join(folder, name),
		`${JSON.stringify(recorded, null, 2)}\n`,
		{
			flag: "wx",
		},
	);
	index[url] = name;
	console.log(`200 ${url}`);
}

function readArguments(argv: string[]): {
	owner: string;
	repo: string;
	paths: string[];
	submodules: string[];
	maxChars: number;
} {
	const [slug, ...rest] = argv;
	const [owner, repo] = (slug ?? "").split("/");
	const paths: string[] = [];
	const submodules: string[] = [];
	let maxChars = sizeLimit;
	for (let i = 0; i < rest.length; i += 1) {
		const word = rest[i] ?? "";
		if (word === "--submodule") {
			i += 1;
			submodules.push(rest[i] ?? "");
		} else if (word === "--max-chars") {
			i += 1;
			maxChars = Number(rest[i]);
		} else {
			paths.push(word);
		}
	}
	if (
		!owner ||
		!repo ||
		paths.length + submodules.length === 0 ||
		!Number.isInteger(maxChars)
	) {
		throw new Error(
			"usage: node scripts/record-files.ts owner/repo [path]... [--submodule other/repo]... [--max-chars N]",
		);
	}
	return { owner, repo, paths, submodules, maxChars };
}

async function main(): Promise<void> {
	const { owner, repo, paths, submodules, maxChars } = readArguments(
		process.argv.slice(2),
	);
	const folder = fileURLToPath(
		new URL(`../fixtures/${owner}__${repo}/`, import.meta.url),
	);
	const repoRecording = await readJson<Recorded>(join(folder, "01-repo.json"));
	const { default_branch: branch } = JSON.parse(repoRecording.body ?? "{}") as {
		default_branch: string;
	};
	const index = await readJson<FixtureIndex>(join(folder, "index.json"));
	for (const path of paths) {
		const name = `10-raw-${path.replaceAll("/", "__")}.json`;
		await record(
			folder,
			index,
			rawUrl(owner, repo, branch, path),
			name,
			"text/plain",
			maxChars,
		);
	}
	for (const submodule of submodules) {
		const [subOwner, subRepo] = submodule.split("/");
		if (!subOwner || !subRepo) throw new Error(`not owner/repo: ${submodule}`);
		const name = `11-submodule-${subOwner}__${subRepo}.json`;
		await record(
			folder,
			index,
			repoUrl(subOwner, subRepo),
			name,
			"application/vnd.github+json",
			maxChars,
		);
	}
	await writeFile(
		join(folder, "index.json"),
		`${JSON.stringify(index, null, 2)}\n`,
	);
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
