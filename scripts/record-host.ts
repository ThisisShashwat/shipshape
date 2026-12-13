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
import { mkdir, writeFile } from "node:fs/promises";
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

/** A commit as the rules read it: no name and no address of a person. */
function keepCommit(item: Record<string, unknown>): Record<string, unknown> {
	const keep = [
		"id",
		"title",
		"message",
		"authored_date",
		"committed_date",
		"sha",
		"created",
	];
	return Object.fromEntries(
		Object.entries(item).filter(([key]) => keep.includes(key)),
	);
}

/** A diff reduced to the lines it adds and removes: the rules count those and read no other. */
function keepDiff(item: Record<string, unknown>): Record<string, unknown> {
	const text = typeof item.diff === "string" ? item.diff : "";
	const lines = text
		.split("\n")
		.filter((line) => line.startsWith("+") || line.startsWith("-"));
	return {
		old_path: item.old_path,
		new_path: item.new_path,
		diff: lines.length > 0 ? `${lines.join("\n")}\n` : "",
	};
}

/** The reduced body of a commit list, a commit's diff or a comparison, or nothing when the address is another kind. */
function reduce(url: string, body: string): string | undefined {
	const isCommits =
		/\/repository\/commits(\?|$)/.test(url) || /\/commits\?/.test(url);
	const isDiff = /\/repository\/commits\/[0-9a-f]+\/diff/.test(url);
	const isCompare = /\/repository\/compare\?/.test(url);
	if (!isCommits && !isDiff && !isCompare) return undefined;
	const parsed = JSON.parse(body) as unknown;
	if (isCompare) {
		const compare = parsed as {
			commits?: Record<string, unknown>[];
			diffs?: Record<string, unknown>[];
		};
		return JSON.stringify({
			commits: (compare.commits ?? []).map(keepCommit),
			diffs: (compare.diffs ?? []).map(keepDiff),
		});
	}
	if (!Array.isArray(parsed)) return undefined;
	const list = parsed as Record<string, unknown>[];
	return JSON.stringify(list.map(isDiff ? keepDiff : keepCommit));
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
				/\/raw\?ref=/.test(url) &&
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
	const license = facts.repo.value.license ?? "none";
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
	console.log(
		`wrote ${saved.length} responses to ${folder} (license ${license}, ${trimmed.length} trimmed)`,
	);
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
