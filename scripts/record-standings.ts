// Records how TestFlight, Apple's lookup, Google Play and Discord answer when asked about a link,
// as the fixture folder `fixtures/standings/`: the tests replay these answers instead of asking.
//
//   node scripts/record-standings.ts [--replace] <service>:<id>[:<country>]...
//
// for example `testflight:AbCd1234 app-store:1234567890:de play-store:com.example.app
// discord-invite:AbCdEf`. Each entry is asked once with the Node transport, through the reader
// itself, so the address and the headers are the ones a check sends. The answer is cut to what the
// reader uses (a page's title and the one sentence that says a beta is closed, an app's name and
// kind, an invite's code, its end date and its server's name, never the person who made it) and an
// answer that is not a 200 is kept whole, it is short. Only the content type and the retry-after
// header are kept: no cookie. Not part of the test suite; a few requests, paced.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { FixtureIndex, Recorded } from "../src/fetch/fixture.ts";
import { nodeTransport } from "../src/fetch/node.ts";
import {
	getStanding,
	standingAddress,
	standingPage,
} from "../src/fetch/standing.ts";
import {
	getMoreStanding,
	moreAddress,
	morePage,
} from "../src/fetch/standing-more.ts";
import type { GetResult, Transport } from "../src/fetch/transport.ts";
import {
	type CoreTarget,
	isMoreTarget,
	type StandingService,
	type StandingTarget,
	standingServices,
} from "../src/model/standing.ts";

const gapMs = 2000;

const addressOf = (target: StandingTarget): string =>
	isMoreTarget(target)
		? moreAddress(target)
		: standingAddress(target as CoreTarget);
const pageOf = (target: StandingTarget): string =>
	isMoreTarget(target) ? morePage(target) : standingPage(target as CoreTarget);
const keptHeaders = ["content-type", "retry-after"];

/** A page cut to its title and the sentence that says a beta takes no testers. */
function reducedPage(body: string): string {
	const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1] ?? "";
	const closed =
		/This beta isn(?:'|&#39;)t accepting any new testers right now\./i.exec(
			body,
		)?.[0];
	return `<!doctype html><html><head><title>${title}</title></head><body>${closed === undefined ? "" : `<p>${closed}</p>`}</body></html>`;
}

const reducers: Record<StandingService, (body: string) => string> = {
	testflight: reducedPage,
	"play-store": reducedPage,
	"chrome-web-store": reducedPage,
	"steam-workshop": reducedPage,
	roblox: reducedPage,
	"app-store": (body) => {
		const json = JSON.parse(body) as {
			resultCount: number;
			results: { trackName?: string; kind?: string }[];
		};
		return JSON.stringify({
			resultCount: json.resultCount,
			results: json.results.map(({ trackName, kind }) => ({ trackName, kind })),
		});
	},
	"discord-invite": (body) => {
		const json = JSON.parse(body) as {
			type?: number;
			code: string;
			expires_at: string | null;
			guild?: { name?: string };
		};
		return JSON.stringify({
			type: json.type,
			code: json.code,
			expires_at: json.expires_at,
			guild: { name: json.guild?.name },
		});
	},
};

type StandingsMeta = {
	entries: {
		file: string;
		service: StandingService;
		id: string;
		country?: string;
		page: string;
		status: number;
		recordedAt: string;
		/** The answer was cut to what the reader uses. */
		reduced?: true;
	}[];
};

async function readJson<T>(file: string, fallback: T): Promise<T> {
	try {
		return JSON.parse(await readFile(file, "utf8")) as T;
	} catch {
		return fallback;
	}
}

const slugOf = (target: StandingTarget): string =>
	[target.service, target.id, target.country]
		.filter((part) => part !== undefined)
		.join("-")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

function readArguments(argv: string[]): {
	targets: StandingTarget[];
	replace: boolean;
} {
	const usage =
		"usage: node scripts/record-standings.ts [--replace] <service>:<id>[:<country>]...";
	const targets: StandingTarget[] = [];
	let replace = false;
	for (const word of argv) {
		if (word === "--replace") {
			replace = true;
			continue;
		}
		const [name, id, country] = word.split(":");
		const service = standingServices.find((candidate) => candidate === name);
		if (service === undefined || !id) throw new Error(usage);
		targets.push({
			service,
			link: `${service}:${id}`,
			id,
			...(country === undefined ? {} : { country }),
		});
	}
	if (targets.length === 0) throw new Error(usage);
	return { targets, replace };
}

async function main(): Promise<void> {
	const { targets, replace } = readArguments(process.argv.slice(2));
	const folder = fileURLToPath(
		new URL("../fixtures/standings/", import.meta.url),
	);
	await mkdir(folder, { recursive: true });
	const index = await readJson<FixtureIndex>(join(folder, "index.json"), {});
	const meta = await readJson<StandingsMeta>(join(folder, "meta.json"), {
		entries: [],
	});
	const real = nodeTransport();
	let lastAsked = 0;
	for (const target of targets) {
		const url = addressOf(target);
		const before = index[url];
		if (before !== undefined && !replace) {
			throw new Error(
				`${url} is already recorded (--replace records it again)`,
			);
		}
		const wait = lastAsked + gapMs - Date.now();
		if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
		lastAsked = Date.now();
		let reply: GetResult | undefined;
		const recording: Transport = {
			kind: real.kind,
			probe: (address, options) => real.probe(address, options),
			loadImage: (address, options) => real.loadImage(address, options),
			get: async (address, options) => {
				reply = await real.get(address, options);
				return reply;
			},
		};
		const fact = isMoreTarget(target)
			? await getMoreStanding(recording, target)
			: await getStanding(recording, target as CoreTarget);
		if (reply === undefined || !reply.readable) {
			throw new Error(`${url}: ${JSON.stringify(fact)}`);
		}
		if (!fact.ok) {
			throw new Error(
				`${url}: the reader could not read it: ${JSON.stringify(fact.why)}`,
			);
		}
		// A page of the services only the command line asks is cut to its title whatever its status
		// (a missing Steam item is a 172 kB page); the others keep a short answer that is not a 200 whole.
		const cut = reply.status === 200 || isMoreTarget(target);
		const headers = Object.fromEntries(
			keptHeaders.flatMap((name) =>
				reply?.readable && reply.headers[name] !== undefined
					? [[name, reply.headers[name]]]
					: [],
			),
		);
		const file = before ?? `${slugOf(target)}.json`;
		const recorded: Recorded = {
			url,
			status: reply.status,
			headers,
			body: cut
				? reducers[target.service](reply.body)
				: reply.body.slice(0, 1000),
		};
		await writeFile(
			join(folder, file),
			`${JSON.stringify(recorded, null, 2)}\n`,
		);
		index[url] = file;
		meta.entries = meta.entries.filter((entry) => entry.file !== file);
		meta.entries.push({
			file,
			service: target.service,
			id: target.id,
			...(target.country === undefined ? {} : { country: target.country }),
			page: pageOf(target),
			status: reply.status,
			recordedAt: new Date().toISOString(),
			...(cut ? { reduced: true as const } : {}),
		});
		console.log(`${reply.status} ${fact.value.state} ${url} -> ${file}`);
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
