// Records how public web pages answer, as the fixture folder `fixtures/pages/`: the Playable URL
// tests replay these answers instead of asking the sites.
//
//   node scripts/record-pages.ts [--limit <characters>] [--replace] <url>...
//
// Each address is asked once with the Node transport (redirects followed and recorded, the first
// byte and total time kept) and added to `index.json` and `meta.json`. An address that is already
// recorded is refused, unless `--replace` says to record it again into its own file. Bodies are cut
// at 6,000 characters (or `--limit`: a page that carries one-time tokens is cut before them) and
// `meta.json` says how much was cut. Only a few headers are kept: no cookie, no token. Not part of
// the test suite.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { FixtureIndex, Recorded } from "../src/fetch/fixture.ts";
import { nodeTransport } from "../src/fetch/node.ts";
import type { HeaderMap } from "../src/fetch/transport.ts";

const keptHeaders = [
	"content-type",
	"server",
	"cf-mitigated",
	"x-vercel-mitigated",
	"x-amzn-waf-action",
	"retry-after",
	"www-authenticate",
];
const defaultLimit = 6000;

type PagesMeta = {
	pages: {
		file: string;
		url: string;
		recordedAt: string;
		/** Set when the body was cut. */
		originalCharacters?: number;
		keptCharacters?: number;
	}[];
};

function keepHeaders(headers: HeaderMap): HeaderMap {
	const kept: HeaderMap = {};
	for (const name of keptHeaders) {
		const value = headers[name];
		if (value !== undefined) kept[name] = value;
	}
	return kept;
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
	try {
		return JSON.parse(await readFile(file, "utf8")) as T;
	} catch {
		return fallback;
	}
}

/** `ramazancetinkaya.github.io/snake-game/nothing-here` becomes `ramazancetinkaya-github-io-snake-game-nothing-here`. */
function slugOf(url: string): string {
	const { host, pathname } = new URL(url);
	return `${host}${pathname}`
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "")
		.slice(0, 60);
}

function readArguments(argv: string[]): {
	urls: string[];
	limit: number;
	replace: boolean;
} {
	const urls: string[] = [];
	let limit = defaultLimit;
	let replace = false;
	for (let at = 0; at < argv.length; at += 1) {
		const word = argv[at] ?? "";
		if (word === "--replace") replace = true;
		else if (word === "--limit") limit = Number(argv[++at]);
		else urls.push(word);
	}
	if (urls.length === 0 || !Number.isInteger(limit) || limit < 1) {
		throw new Error(
			"usage: node scripts/record-pages.ts [--limit <characters>] [--replace] <url>...",
		);
	}
	return { urls, limit, replace };
}

async function main(): Promise<void> {
	const { urls, limit, replace } = readArguments(process.argv.slice(2));
	const folder = fileURLToPath(new URL("../fixtures/pages/", import.meta.url));
	await mkdir(folder, { recursive: true });
	const index = await readJson<FixtureIndex>(join(folder, "index.json"), {});
	const meta = await readJson<PagesMeta>(join(folder, "meta.json"), {
		pages: [],
	});
	const transport = nodeTransport();
	for (const url of urls) {
		const before = index[url];
		if (before !== undefined && !replace) {
			throw new Error(
				`${url} is already recorded (--replace records it again)`,
			);
		}
		const result = await transport.get(url, { maxBytes: 2_000_000 });
		if (!result.readable)
			throw new Error(`${url}: ${JSON.stringify(result.why)}`);
		const number = String(Object.keys(index).length + 1).padStart(2, "0");
		const file = before ?? `${number}-${slugOf(url)}.json`;
		const cut = result.body.length > limit;
		const recorded: Recorded = {
			url,
			status: result.status,
			headers: keepHeaders(result.headers),
			body: result.body.slice(0, limit),
			timing: {
				firstByteMs: Math.round(result.timing.firstByteMs),
				totalMs: Math.round(result.timing.totalMs),
			},
		};
		if (result.url !== url) recorded.finalUrl = result.url;
		if (result.redirects.length > 0) recorded.redirects = result.redirects;
		if (cut) recorded.truncated = true;
		await writeFile(
			join(folder, file),
			`${JSON.stringify(recorded, null, 2)}\n`,
		);
		index[url] = file;
		meta.pages = meta.pages.filter((page) => page.file !== file);
		meta.pages.push({
			file,
			url,
			recordedAt: new Date().toISOString(),
			...(cut
				? { originalCharacters: result.body.length, keptCharacters: limit }
				: {}),
		});
		console.log(`${result.status} ${url} -> ${file}${cut ? " (cut)" : ""}`);
	}
	await writeFile(
		join(folder, "index.json"),
		`${JSON.stringify(index, null, 2)}\n`,
	);
	await writeFile(
		join(folder, "meta.json"),
		`${JSON.stringify(meta, null, 2)}\n`,
	);
}

main().catch((error: unknown) => {
	console.error(error instanceof Error ? error.message : error);
	process.exitCode = 1;
});
