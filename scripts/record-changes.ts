// Adds what HIST-SIGNIFICANT and DUP-UPDATE-NEW-WORK read to a fixture folder that already exists:
// the detail of each of the newest commits (the files it changed), and for each `--since` date the
// commit before it and its comparison with the default branch.
//
//   node scripts/record-changes.ts owner/repo [--since 2026-11-02]...
//
// Every response is cut to the fields the rules read (a hash, the two dates, the message and each
// file's name and line counts), so a recording holds no name or address of a person and no patch.
// It needs one request per commit and two per date, so it asks GitHub's rate limit first (that
// question is free) and stops, naming the reset time, when the quota is too low: it never waits and
// never retries. Set GITHUB_TOKEN for a higher limit: it is sent to api.github.com only and never
// stored. Not part of the test suite.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { significantCommits } from "../src/catalogue/thresholds.ts";
import type {
	FixtureIndex,
	FixtureMeta,
	Recorded,
} from "../src/fetch/fixture.ts";
import {
	commitBeforeUrl,
	commitUrl,
	compareUrl,
	githubApi,
} from "../src/fetch/github-urls.ts";
import { nodeTransport } from "../src/fetch/node.ts";
import { keepHeaders } from "./record-headers.ts";

const json = "application/vnd.github+json";
const transport = nodeTransport({ token: process.env.GITHUB_TOKEN });

type Item = {
	sha: string;
	commit: {
		author: { date: string };
		committer: { date: string };
		message: string;
	};
	files?: { filename: string; additions?: number; deletions?: number }[];
};

type Files = NonNullable<Item["files"]>;

/** Each file as its name and line counts: no patch. */
const keepFiles = (files: Files) =>
	files.map(({ filename, additions, deletions }) => ({
		filename,
		additions: additions ?? 0,
		deletions: deletions ?? 0,
	}));

/** A commit cut to what the rules read: no names, no addresses, no patches. */
function keepCommit(item: Item): Item {
	return {
		sha: item.sha,
		commit: {
			author: { date: item.commit.author.date },
			committer: { date: item.commit.committer.date },
			message: item.commit.message,
		},
		...(item.files ? { files: keepFiles(item.files) } : {}),
	};
}

/** A commit, a list of commits or a comparison, cut by `keepCommit`. */
function reduce(body: string): string {
	const parsed = JSON.parse(body) as
		| Item
		| Item[]
		| { total_commits: number; commits: Item[]; files: Files };
	if (Array.isArray(parsed)) return JSON.stringify(parsed.map(keepCommit));
	if ("total_commits" in parsed) {
		return JSON.stringify({
			total_commits: parsed.total_commits,
			commits: parsed.commits.map(keepCommit),
			files: keepFiles(parsed.files),
		});
	}
	return JSON.stringify(keepCommit(parsed));
}

async function checkQuota(needed: number): Promise<void> {
	const result = await transport.get(`${githubApi}/rate_limit`, {
		headers: { accept: json },
	});
	if (!result.readable) throw new Error(JSON.stringify(result.why));
	const { remaining, reset } = (
		JSON.parse(result.body) as {
			resources: { core: { remaining: number; reset: number } };
		}
	).resources.core;
	if (remaining < needed) {
		throw new Error(
			`needs ${needed} requests and GitHub allows ${remaining} until ${new Date(reset * 1000).toISOString()}: run it again then`,
		);
	}
	console.log(`${needed} requests needed, ${remaining} allowed`);
}

type Written = { name: string; recorded: Recorded };

async function record(name: string, url: string): Promise<Written> {
	const result = await transport.get(url, { headers: { accept: json } });
	if (!result.readable) {
		throw new Error(`${url}: ${JSON.stringify(result.why)}`);
	}
	console.log(`${result.status} ${url}`);
	const recorded: Recorded = {
		url,
		status: result.status,
		headers: keepHeaders(result.headers),
		body: result.status === 200 ? reduce(result.body) : result.body,
	};
	return { name, recorded };
}

function readArguments(argv: string[]): {
	owner: string;
	repo: string;
	since: string[];
} {
	const [slug, ...words] = argv;
	const [owner, repo] = (slug ?? "").split("/");
	const bad =
		!owner ||
		!repo ||
		words.length % 2 !== 0 ||
		words.some(
			(word, i) =>
				(i % 2 === 0 && word !== "--since") ||
				(i % 2 === 1 && !/^\d{4}-\d{2}-\d{2}$/.test(word)),
		);
	if (bad || !owner || !repo) {
		throw new Error(
			"usage: node scripts/record-changes.ts owner/repo [--since 2026-11-02]...",
		);
	}
	return { owner, repo, since: words.filter((_, i) => i % 2 === 1) };
}

async function readJson<T>(path: string): Promise<T> {
	return JSON.parse(await readFile(path, "utf8")) as T;
}

async function main(): Promise<void> {
	const { owner, repo, since } = readArguments(process.argv.slice(2));
	const folder = join(
		fileURLToPath(new URL("../fixtures/", import.meta.url)),
		`${owner}__${repo}`,
	);
	const index = await readJson<FixtureIndex>(join(folder, "index.json"));
	const meta = await readJson<FixtureMeta>(join(folder, "meta.json"));
	const repoRecord = await readJson<Recorded>(join(folder, "01-repo.json"));
	const branch = (
		JSON.parse(repoRecord.body ?? "{}") as { default_branch: string }
	).default_branch;
	const first = await readJson<Recorded>(join(folder, "05-commits-first.json"));
	const newest = (JSON.parse(first.body ?? "[]") as { sha: string }[])
		.slice(0, significantCommits.read)
		.map(({ sha }) => sha)
		.filter((sha) => index[commitUrl(owner, repo, sha)] === undefined);
	await checkQuota(newest.length + since.length * 2);
	const written: Written[] = [];
	for (const [position, sha] of newest.entries()) {
		written.push(
			await record(
				`13-commit-${String(position + 1).padStart(2, "0")}`,
				commitUrl(owner, repo, sha),
			),
		);
	}
	for (const date of since) {
		const cut = `${date}T23:59:59Z`;
		const before = await record(
			`14-since-${date}-before`,
			commitBeforeUrl(owner, repo, cut),
		);
		written.push(before);
		const base = (
			JSON.parse(before.recorded.body ?? "[]") as { sha: string }[]
		)[0]?.sha;
		if (base !== undefined) {
			written.push(
				await record(
					`14-since-${date}-compare`,
					compareUrl(owner, repo, base, branch),
				),
			);
		}
	}
	if (written.length === 0) {
		console.log("nothing to record: every response is already in the folder");
		return;
	}
	for (const { name, recorded } of written) {
		await writeFile(
			join(folder, `${name}.json`),
			`${JSON.stringify(recorded, null, 2)}\n`,
		);
		index[recorded.url] = `${name}.json`;
		meta.reduced = [...new Set([...(meta.reduced ?? []), `${name}.json`])];
	}
	// A second run adds to what the first recorded: the commits opened and the dates compared.
	meta.changes = {
		recordedAt: new Date().toISOString(),
		commits: (meta.changes?.commits ?? 0) + newest.length,
		since: [...new Set([...(meta.changes?.since ?? []), ...since])],
	};
	await writeFile(
		join(folder, "index.json"),
		`${JSON.stringify(index, null, 2)}\n`,
	);
	await writeFile(
		join(folder, "meta.json"),
		`${JSON.stringify(meta, null, 2)}\n`,
	);
	console.log(`wrote ${written.length} responses to ${folder}`);
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
