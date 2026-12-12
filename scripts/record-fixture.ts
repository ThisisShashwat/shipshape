// Records the GitHub API responses a full check of one public repository needs, as a fixture folder.
//
//   node scripts/record-fixture.ts owner/repo [--own] [--also <api url>]...
//
// It writes fixtures/owner__repo/ (one file per response, index.json, meta.json) and refuses to
// touch a folder that already exists. Only repositories under a permissive license are recorded;
// the license is read from the API before anything is written. `--own` is for this project's own
// repository only: it skips that check (the project has chosen no license), writes `own: true` in
// meta.json, and keeps of each commit only its hash, dates and message (listed in `reduced`), so
// the recording holds no name or address of a person. Set GITHUB_TOKEN for a higher rate limit: it is sent to
// api.github.com only and never stored. Not part of the test suite.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type {
	FixtureIndex,
	FixtureMeta,
	Recorded,
} from "../src/fetch/fixture.ts";
import {
	commitsUrl,
	commitUrl,
	languagesUrl,
	readmeUrl,
	releasesUrl,
	repoUrl,
	treeUrl,
} from "../src/fetch/github-urls.ts";
import { nodeTransport } from "../src/fetch/node.ts";
import type { HeaderMap } from "../src/fetch/transport.ts";

const permissiveLicenses = [
	"MIT",
	"Apache-2.0",
	"BSD-2-Clause",
	"BSD-3-Clause",
	"ISC",
	"Unlicense",
	"CC0-1.0",
];
const readmeLimit = 20_000;
const json = "application/vnd.github+json";
const raw = "application/vnd.github.raw+json";

const transport = nodeTransport({ token: process.env.GITHUB_TOKEN });
const files: { name: string; recorded: Recorded }[] = [];
const trimmed: FixtureMeta["trimmed"] = [];
const reduced: string[] = [];

type CommitItem = {
	sha: string;
	commit: {
		author: { date: string };
		committer: { date: string };
		message: string;
	};
	files?: { filename: string }[];
};

/** Only what the rules read of a commit: its hash, its two dates, its message, the files it lists. */
function keepCommit(item: CommitItem): CommitItem {
	return {
		sha: item.sha,
		commit: {
			author: { date: item.commit.author.date },
			committer: { date: item.commit.committer.date },
			message: item.commit.message,
		},
		...(item.files
			? { files: item.files.map(({ filename }) => ({ filename })) }
			: {}),
	};
}

/** A commit response (a list or one commit) cut to `keepCommit`: no name or address of a person is kept. */
function commitsOnly(body: string): string {
	const parsed = JSON.parse(body) as CommitItem | CommitItem[];
	return JSON.stringify(
		Array.isArray(parsed) ? parsed.map(keepCommit) : keepCommit(parsed),
	);
}

function keepHeaders(headers: HeaderMap): HeaderMap {
	const kept: HeaderMap = {};
	for (const [name, value] of Object.entries(headers)) {
		if (
			["content-type", "link", "etag"].includes(name) ||
			name.startsWith("x-ratelimit-")
		) {
			kept[name] = value;
		}
	}
	return kept;
}

/** Ask for an address, keep the answer under a file name, and return it. */
async function record(
	name: string,
	url: string,
	accept = json,
	limit?: number,
	reduce?: (body: string) => string,
): Promise<Recorded> {
	const result = await transport.get(url, { headers: { accept } });
	if (!result.readable)
		throw new Error(`${url}: ${JSON.stringify(result.why)}`);
	const recorded: Recorded = {
		url,
		status: result.status,
		headers: keepHeaders(result.headers),
		body: reduce ? reduce(result.body) : result.body,
	};
	if (reduce) reduced.push(`${name}.json`);
	if (result.truncated) recorded.truncated = true;
	if (limit !== undefined && result.body.length > limit) {
		trimmed.push({
			file: `${name}.json`,
			keptCharacters: limit,
			originalCharacters: result.body.length,
		});
		recorded.body = result.body.slice(0, limit);
		recorded.truncated = true;
	}
	files.push({ name, recorded });
	console.log(`${result.status} ${url}`);
	return recorded;
}

function parseBody<T>(recorded: Recorded): T {
	return JSON.parse(recorded.body ?? "null") as T;
}

/** The number of the last page in a `Link` header, if there is one. */
function lastPage(link: string | undefined): number | undefined {
	const match = /[?&]page=(\d+)[^>]*>;\s*rel="last"/.exec(link ?? "");
	return match ? Number(match[1]) : undefined;
}

async function recordProject(
	owner: string,
	repo: string,
	own: boolean,
): Promise<{ license: string }> {
	const repoRecord = await record("01-repo", repoUrl(owner, repo));
	const info = parseBody<{
		default_branch: string;
		license: { spdx_id: string } | null;
	}>(repoRecord);
	const license = info.license?.spdx_id ?? "none";
	if (!own && !permissiveLicenses.includes(license)) {
		throw new Error(
			`${owner}/${repo} has license ${license}: only ${permissiveLicenses.join(", ")} are recorded`,
		);
	}
	await record("02-tree", treeUrl(owner, repo, info.default_branch));
	await record("03-readme", readmeUrl(owner, repo), raw, readmeLimit);
	await record("04-languages", languagesUrl(owner, repo));
	const cut = own ? commitsOnly : undefined;
	const first = await record(
		"05-commits-first",
		commitsUrl(owner, repo),
		json,
		undefined,
		cut,
	);
	const last = lastPage(first.headers.link);
	const oldestPage =
		last && last > 1
			? await record(
					"06-commits-last",
					commitsUrl(owner, repo, last),
					json,
					undefined,
					cut,
				)
			: first;
	const commits = parseBody<{ sha: string }[]>(oldestPage);
	const oldest = commits.at(-1);
	if (oldest)
		await record(
			"07-commit-oldest",
			commitUrl(owner, repo, oldest.sha),
			json,
			undefined,
			cut,
		);
	await record("08-releases", releasesUrl(owner, repo));
	return { license };
}

async function recordExtra(urls: string[]): Promise<void> {
	for (const [position, url] of urls.entries()) {
		await record(`09-also-${position + 1}`, url);
	}
}

async function writeFolder(
	folder: string,
	repository: string,
	license: string,
	own: boolean,
): Promise<void> {
	await mkdir(folder);
	const index: FixtureIndex = {};
	for (const { name, recorded } of files) {
		await writeFile(
			join(folder, `${name}.json`),
			`${JSON.stringify(recorded, null, 2)}\n`,
		);
		index[recorded.url] = `${name}.json`;
	}
	const meta: FixtureMeta = {
		repository,
		license,
		...(own ? { own: true } : {}),
		recordedAt: new Date().toISOString(),
		trimmed,
		...(reduced.length > 0 ? { reduced } : {}),
	};
	await writeFile(
		join(folder, "index.json"),
		`${JSON.stringify(index, null, 2)}\n`,
	);
	await writeFile(
		join(folder, "meta.json"),
		`${JSON.stringify(meta, null, 2)}\n`,
	);
}

function readArguments(argv: string[]): {
	owner: string;
	repo: string;
	own: boolean;
	also: string[];
} {
	const [slug, ...words] = argv;
	const own = words[0] === "--own";
	const rest = own ? words.slice(1) : words;
	const [owner, repo] = (slug ?? "").split("/");
	if (
		!owner ||
		!repo ||
		rest.length % 2 !== 0 ||
		rest.some((word, i) => i % 2 === 0 && word !== "--also")
	) {
		throw new Error(
			"usage: node scripts/record-fixture.ts owner/repo [--own] [--also <api url>]...",
		);
	}
	return { owner, repo, own, also: rest.filter((_, i) => i % 2 === 1) };
}

async function main(): Promise<void> {
	const { owner, repo, own, also } = readArguments(process.argv.slice(2));
	const root = fileURLToPath(new URL("../fixtures/", import.meta.url));
	const folder = join(root, `${owner}__${repo}`);
	await mkdir(root, { recursive: true });
	const { license } = await recordProject(owner, repo, own);
	await recordExtra(also);
	await writeFolder(folder, `${owner}/${repo}`, license, own);
	console.log(
		`wrote ${files.length} responses to ${folder} (license ${license}, ${trimmed.length} trimmed)`,
	);
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
