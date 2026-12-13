// Records what a full check of one public project on GitLab or Codeberg asks of its host, as a fixture
// folder, by running the check over a transport that saves every request it makes.
//
//   node scripts/record-host.ts <project url> [--since 2026-11-02]
//
// It writes fixtures/<host>__<owner>__<name>/ (one file per response, index.json, meta.json) and
// refuses to touch a folder that exists (`--again` writes over the files of one it recorded in the
// same sitting, and removes none). Only a project under a permissive license is recorded; the
// license is read from the host's answer before anything is written. Commits are cut to a hash, two
// dates and a message, and a diff to its added and removed lines, so no name, address or patch text
// is stored (`meta.json` lists those files under `reduced`). No Playable URL is given, so no site but
// the host is asked. The hosts are anonymous: no token is read or sent. Not part of the test suite.
import { mkdir, readdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseCodeUrl } from "../src/analyse/url.ts";
import { checkSubmission } from "../src/engine/check.ts";
import type {
	FixtureIndex,
	FixtureMeta,
	Recorded,
} from "../src/fetch/fixture.ts";
import { nodeTransport } from "../src/fetch/node.ts";
import type {
	GetOptions,
	GetResult,
	Transport,
} from "../src/fetch/transport.ts";
import { isCalendarDate } from "../src/model/calendar-date.ts";
import { keepHeaders } from "./record-headers.ts";

const permissive = [
	"MIT",
	"Apache-2.0",
	"BSD-2-Clause",
	"BSD-3-Clause",
	"ISC",
	"Unlicense",
	"CC0-1.0",
];
/** A README is kept to this many characters, as the GitHub recorder keeps it. */
const readmeLimit = 20_000;

type Saved = { name: string; recorded: Recorded; reduced: boolean };
const saved: Saved[] = [];
const trimmed: FixtureMeta["trimmed"] = [];

type Json = Record<string, unknown>;

const object = (value: unknown): Json =>
	typeof value === "object" && value !== null ? (value as Json) : {};

/** A commit as the rules read it, GitLab's or Forgejo's: no name and no address of a person. */
function keepCommit(item: Json): Json {
	const kept: Json = {};
	for (const key of [
		"id",
		"title",
		"message",
		"authored_date",
		"committed_date",
		"sha",
		"created",
	]) {
		if (key in item) kept[key] = item[key];
	}
	// Forgejo nests the message and the two dates under `commit`.
	if ("commit" in item) {
		const commit = object(item.commit);
		kept.commit = {
			author: { date: object(commit.author).date },
			committer: { date: object(commit.committer).date },
			message: commit.message,
		};
	}
	return kept;
}

/** A diff (GitLab's JSON entry) reduced to one `+` or `-` for each line it adds or removes: the rules count those and read no text, so none is kept. */
function keepDiff(item: Json): Json {
	const text = typeof item.diff === "string" ? item.diff : "";
	const marks = text
		.split("\n")
		.filter((line) => line.startsWith("+") || line.startsWith("-"))
		.map((line) => line[0]);
	return {
		old_path: item.old_path,
		new_path: item.new_path,
		diff: marks.length > 0 ? `${marks.join("\n")}\n` : "",
	};
}

/** A unified diff (Forgejo's `.diff`) with its file headers and hunk marks, and one `+` or `-` for each changed line: no text of the code. */
function keepUnifiedDiff(text: string): string {
	const out: string[] = [];
	let inHunk = false;
	for (const line of text.split("\n")) {
		if (line.startsWith("diff --git ")) {
			inHunk = false;
			out.push(line);
		} else if (line.startsWith("@@")) {
			inHunk = true;
			out.push("@@");
		} else if (inHunk) {
			if (line.startsWith("+") || line.startsWith("-")) out.push(line[0] ?? "");
		} else if (
			/^(rename (from|to) |--- |\+\+\+ |new file mode|deleted file mode|Binary files)/.test(
				line,
			)
		) {
			out.push(line);
		}
	}
	return `${out.join("\n")}\n`;
}

/** A Forgejo repository as the client reads it: the fields it takes, none of the owner's. */
function keepForgejoRepo(repo: Json): Json {
	const kept: Json = {};
	for (const key of [
		"full_name",
		"private",
		"archived",
		"fork",
		"template",
		"empty",
		"default_branch",
		"size",
		"description",
		"website",
		"topics",
		"language",
		"created_at",
		"updated_at",
		"stars_count",
		"html_url",
	]) {
		if (key in repo) kept[key] = repo[key];
	}
	if (repo.parent) kept.parent = { full_name: object(repo.parent).full_name };
	return kept;
}

const pick = (item: Json, keys: string[]): Json =>
	Object.fromEntries(
		keys.filter((key) => key in item).map((key) => [key, item[key]]),
	);

/**
 * A release as the client reads it: its names and dates and the name of each file. GitLab's holds
 * its author and the release's commit, with a person's name and address; Forgejo's the same.
 */
function keepRelease(item: Json): Json {
	const kept = pick(item, [
		"name",
		"tag_name",
		"draft",
		"prerelease",
		"upcoming_release",
		"released_at",
		"published_at",
	]);
	const assets = item.assets;
	if (Array.isArray(assets)) {
		kept.assets = assets.map((asset) =>
			pick(object(asset), ["name", "size", "download_count"]),
		);
	} else if (typeof assets === "object" && assets !== null) {
		const links = object(assets).links;
		kept.assets = {
			links: (Array.isArray(links) ? links : []).map((link) =>
				pick(object(link), ["name"]),
			),
		};
	}
	return kept;
}

/** The reduced body of a response that holds a person's name or a patch, or nothing when the address is another kind. */
function reduce(url: string, body: string): string | undefined {
	const path = new URL(url).pathname;
	if (/\/releases$/.test(path)) {
		const parsed = JSON.parse(body) as unknown;
		return Array.isArray(parsed)
			? JSON.stringify(parsed.map((item) => keepRelease(object(item))))
			: undefined;
	}
	if (/\/git\/commits\/[0-9a-f]+\.diff$/.test(path))
		return keepUnifiedDiff(body);
	if (/^\/api\/v1\/repos\/[^/]+\/[^/]+$/.test(path)) {
		return JSON.stringify(keepForgejoRepo(object(JSON.parse(body))));
	}
	const isCommits =
		/\/repository\/commits$/.test(path) || /\/commits$/.test(path);
	const isDiff = /\/repository\/commits\/[0-9a-f]+\/diff$/.test(path);
	const isCompare =
		/\/repository\/compare$/.test(path) || /\/compare\/[^/]+$/.test(path);
	if (!isCommits && !isDiff && !isCompare) return undefined;
	const parsed = JSON.parse(body) as unknown;
	if (isCompare) {
		const compare = object(parsed);
		const list = (value: unknown): Json[] =>
			Array.isArray(value) ? (value as Json[]) : [];
		return JSON.stringify({
			// Forgejo gives a count, GitLab does not.
			...("total_commits" in compare
				? { total_commits: compare.total_commits }
				: {}),
			commits: list(compare.commits).map(keepCommit),
			...("diffs" in compare
				? { diffs: list(compare.diffs).map(keepDiff) }
				: {}),
			...("files" in compare
				? {
						files: list(compare.files).map((file) => ({
							filename: file.filename,
							status: file.status,
						})),
					}
				: {}),
		});
	}
	if (!Array.isArray(parsed)) return undefined;
	return JSON.stringify((parsed as Json[]).map(isDiff ? keepDiff : keepCommit));
}

/** The permissive license a license file is the text of, or nothing: the standard first words of each. */
function licenseFromText(text: string): string | undefined {
	const flat = text.replace(/\s+/g, " ").trim();
	if (
		/^MIT License/i.test(flat) ||
		/Permission is hereby granted, free of charge/.test(flat)
	) {
		return "MIT";
	}
	if (/Apache License,? Version 2\.0/.test(flat)) return "Apache-2.0";
	if (/CC0 1\.0 Universal/.test(flat)) return "CC0-1.0";
	if (
		/free and unencumbered software released into the public domain/.test(flat)
	) {
		return "Unlicense";
	}
	if (
		/Permission to use, copy, modify, and\/or distribute this software for any purpose/.test(
			flat,
		)
	) {
		return "ISC";
	}
	if (/Redistribution and use in source and binary forms/.test(flat)) {
		return /Neither the name of/.test(flat) ? "BSD-3-Clause" : "BSD-2-Clause";
	}
	return undefined;
}

/** The real transport, remembering each answer of a `get` under the number it was asked in. */
function recording(inner: Transport): Transport {
	return {
		kind: inner.kind,
		async get(url: string, options?: GetOptions): Promise<GetResult> {
			const result = await inner.get(url, options);
			if (!result.readable) return result;
			const cut = reduce(url, result.body);
			const recorded: Recorded = {
				url,
				status: result.status,
				headers: keepHeaders(result.headers),
				...(options?.binary
					? {
							bodyBase64: Buffer.from(
								result.bytes ?? new Uint8Array(),
							).toString("base64"),
						}
					: { body: cut ?? result.body }),
				...(result.truncated ? { truncated: true } : {}),
			};
			if (
				recorded.body !== undefined &&
				/\/raw(\/[^?]*)?\?ref=/.test(url) &&
				recorded.body.length > readmeLimit
			) {
				const name = `${String(saved.length + 1).padStart(2, "0")}-${slug(url)}.json`;
				trimmed.push({
					file: name,
					keptCharacters: readmeLimit,
					originalCharacters: recorded.body.length,
				});
				recorded.body = recorded.body.slice(0, readmeLimit);
				recorded.truncated = true;
			}
			saved.push({
				name: `${String(saved.length + 1).padStart(2, "0")}-${slug(url)}`,
				recorded,
				reduced: cut !== undefined,
			});
			console.log(`${result.status} ${url}`);
			return result;
		},
		probe: (url) => inner.probe(url),
		loadImage: (url) => inner.loadImage(url),
	};
}

/** A short word for the file a response is kept in: the last parts of the address's path. */
function slug(url: string): string {
	const path = decodeURIComponent(new URL(url).pathname)
		.replace(/^\/api\/v\d\//, "")
		.replace(/^(projects|repos)\/[^/]+(\/[^/]+)?\//, "");
	return (path || "project")
		.replace(/[^a-zA-Z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 40);
}

function readArguments(argv: string[]): {
	url: string;
	since?: string;
	again: boolean;
} {
	const [url, ...rest] = argv;
	const again = rest.includes("--again");
	const words = rest.filter((word) => word !== "--again");
	const since = words[0] === "--since" ? words[1] : undefined;
	const bad =
		!url ||
		words.length > 2 ||
		(words.length > 0 &&
			(words[0] !== "--since" || !isCalendarDate(words[1] ?? "")));
	if (bad || !url) {
		throw new Error(
			"usage: node scripts/record-host.ts <project url> [--since 2026-11-02] [--again]",
		);
	}
	return since === undefined ? { url, again } : { url, since, again };
}

async function main(): Promise<void> {
	const { url, since, again } = readArguments(process.argv.slice(2));
	const code = parseCodeUrl(url);
	if (!code.ok || !["gitlab", "codeberg"].includes(code.value.provider)) {
		throw new Error(
			"the address must be a project on gitlab.com or codeberg.org",
		);
	}
	const { host, owner, name } = code.value;
	const { facts } = await checkSubmission(
		{
			codeUrl: url,
			playableUrl: "",
			...(since ? { previousSubmissionDate: since } : {}),
		},
		recording(nodeTransport({})),
		{ toolVersion: "record-host" },
	);
	// A response that the host's limit refused is no recording: write nothing and say when to come back.
	const refused = saved.find((one) => one.recorded.status === 429);
	if (refused) {
		throw new Error(
			`${host} answered 429 to ${refused.recorded.url}: nothing was written (${refused.recorded.headers["ratelimit-reset"] ?? "see its Retry-After"})`,
		);
	}
	if (!facts.repo?.ok) {
		throw new Error(
			`the project could not be read: ${JSON.stringify(facts.repo?.why)}`,
		);
	}
	// A host that names no license (Codeberg) is read from the license file, which the check read.
	const licenseFile = facts.licenseText?.ok
		? Object.values(facts.licenseText.value).find((file) => file.ok)
		: undefined;
	const license =
		facts.repo.value.license ??
		licenseFromText(licenseFile?.ok ? licenseFile.text : "") ??
		"none";
	if (!permissive.includes(license)) {
		throw new Error(
			`${host}/${owner}/${name} has license ${license}: only ${permissive.join(", ")} are recorded`,
		);
	}
	const folder = join(
		fileURLToPath(new URL("../fixtures/", import.meta.url)),
		`${host}__${`${owner}/${name}`.replaceAll("/", "__")}`,
	);
	// A folder that exists is never touched, unless `--again` says it is one this script wrote a
	// moment ago and is being written again (its files are replaced, none is removed).
	await mkdir(folder, { recursive: again });
	const index: FixtureIndex = {};
	for (const { name: file, recorded } of saved) {
		await writeFile(
			join(folder, `${file}.json`),
			`${JSON.stringify(recorded, null, 2)}\n`,
		);
		index[recorded.url] = `${file}.json`;
	}
	const meta: FixtureMeta = {
		repository: `${host}/${owner}/${name}`,
		license,
		recordedAt: new Date().toISOString(),
		trimmed,
		reduced: saved
			.filter((one) => one.reduced)
			.map((one) => `${one.name}.json`),
		...(since
			? {
					changes: {
						recordedAt: new Date().toISOString(),
						commits: 0,
						since: [since],
					},
				}
			: {}),
	};
	await writeFile(
		join(folder, "index.json"),
		`${JSON.stringify(index, null, 2)}\n`,
	);
	await writeFile(
		join(folder, "meta.json"),
		`${JSON.stringify(meta, null, 2)}\n`,
	);
	// A second recording of a folder can leave files that the new index does not list: they are moved
	// to .tmp/ (never deleted), so the folder holds exactly what its index says.
	const listed = new Set(Object.values(index));
	const left = (await readdir(folder)).filter(
		(file) =>
			file !== "index.json" && file !== "meta.json" && !listed.has(file),
	);
	if (left.length > 0) {
		const parked = fileURLToPath(
			new URL(`../.tmp/stale-${host}__${name}/`, import.meta.url),
		);
		await mkdir(parked, { recursive: true });
		for (const file of left)
			await rename(join(folder, file), join(parked, file));
		console.log(
			`moved ${left.length} files the index does not list to ${parked}`,
		);
	}
	console.log(
		`wrote ${saved.length} responses to ${folder} (license ${license}, ${trimmed.length} trimmed)`,
	);
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
