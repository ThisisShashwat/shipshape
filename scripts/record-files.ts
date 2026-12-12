// Adds raw files (package manifests, a bill of materials) to a fixture that is already recorded.
//
//   node scripts/record-files.ts owner/repo path [path]...
//
// The files come from raw.githubusercontent.com at the repository's default branch (read from the
// recorded 01-repo.json), so they use no GitHub API requests. Each is written next to the other
// recordings as 10-raw-<path>.json and added to index.json; an address that is already recorded is
// refused, and nothing is overwritten. Files over 20,000 characters are refused. Not part of the
// test suite.
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { FixtureIndex, Recorded } from "../src/fetch/fixture.ts";
import { rawUrl } from "../src/fetch/github-urls.ts";
import { nodeTransport } from "../src/fetch/node.ts";

const sizeLimit = 20_000;
const transport = nodeTransport({});

async function readJson<T>(file: string): Promise<T> {
	return JSON.parse(await readFile(file, "utf8")) as T;
}

async function recordFile(
	folder: string,
	index: FixtureIndex,
	owner: string,
	repo: string,
	branch: string,
	path: string,
): Promise<void> {
	const url = rawUrl(owner, repo, branch, path);
	const name = `10-raw-${path.replaceAll("/", "__")}.json`;
	if (index[url] !== undefined || existsSync(join(folder, name))) {
		throw new Error(`${url} is already recorded`);
	}
	const result = await transport.get(url, {
		headers: { accept: "text/plain" },
	});
	if (!result.readable) {
		throw new Error(`${url}: ${JSON.stringify(result.why)}`);
	}
	if (result.status !== 200) throw new Error(`${url}: status ${result.status}`);
	if (result.body.length > sizeLimit) {
		throw new Error(
			`${url}: ${result.body.length} characters, over ${sizeLimit}`,
		);
	}
	const recorded: Recorded = {
		url,
		status: result.status,
		headers: { "content-type": result.headers["content-type"] ?? "text/plain" },
		body: result.body,
	};
	await writeFile(
		join(folder, name),
		`${JSON.stringify(recorded, null, 2)}\n`,
		{ flag: "wx" },
	);
	index[url] = name;
	console.log(`200 ${url}`);
}

async function main(): Promise<void> {
	const [slug, ...paths] = process.argv.slice(2);
	const [owner, repo] = (slug ?? "").split("/");
	if (!owner || !repo || paths.length === 0) {
		throw new Error(
			"usage: node scripts/record-files.ts owner/repo path [path]...",
		);
	}
	const folder = fileURLToPath(
		new URL(`../fixtures/${owner}__${repo}/`, import.meta.url),
	);
	const repoRecording = await readJson<Recorded>(join(folder, "01-repo.json"));
	const { default_branch: branch } = JSON.parse(repoRecording.body ?? "{}") as {
		default_branch: string;
	};
	const index = await readJson<FixtureIndex>(join(folder, "index.json"));
	for (const path of paths) {
		await recordFile(folder, index, owner, repo, branch, path);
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
