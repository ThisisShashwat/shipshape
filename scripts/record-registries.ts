// Records how package registries and listing sites answer, as the fixture folder
// `fixtures/registries/`: the registry tests replay these answers instead of asking the sites.
//
//   node scripts/record-registries.ts [--replace] <service>:<name>...
//
// for example `npm:hiper pypi:six crates:hexyl firefox-addons:ublock-origin modrinth:sodium
// docker-hub:library/nginx`. Each entry is asked once with the Node transport, at the address the
// client uses, and added to `index.json` and `meta.json`. A name that is already recorded is
// refused, unless `--replace` says to record it again into its own file. Only the fields the rules
// read are kept (an answer's long texts and the names of the people behind it are dropped), and
// `meta.json` lists them; an answer that is not a 200 is kept whole, it is short. Only the
// content type and the retry-after header are kept: no cookie, no token. Not part of the test suite.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { FixtureIndex, Recorded } from "../src/fetch/fixture.ts";
import { nodeTransport } from "../src/fetch/node.ts";
import { registryAddress, registryPage } from "../src/fetch/registries.ts";
import type { HeaderMap } from "../src/fetch/transport.ts";
import {
	type RegistryService,
	registryServices,
} from "../src/model/registry.ts";

/** The paths of the answer that are kept; `*` stands for every item of a list. */
const kept: Record<RegistryService, string[]> = {
	npm: ["name", "version", "repository", "homepage", "bin"],
	pypi: [
		"info.name",
		"info.version",
		"info.home_page",
		"info.project_urls",
		"info.project_url",
	],
	crates: [
		"crate.name",
		"crate.repository",
		"crate.homepage",
		"crate.newest_version",
		"crate.max_version",
		"versions.*.num",
		"versions.*.bin_names",
	],
	"firefox-addons": ["slug", "status", "is_disabled", "url"],
	modrinth: ["slug", "status", "project_type", "source_url", "title"],
	"docker-hub": [
		"name",
		"namespace",
		"is_private",
		"status_description",
		"repository_type",
	],
};

const keptHeaders = ["content-type", "retry-after"];
/** crates.io asks for at most one request a second. */
const gapMs = 1100;

type RegistriesMeta = {
	entries: {
		file: string;
		service: RegistryService;
		name: string;
		url: string;
		status: number;
		recordedAt: string;
		/** The paths of the answer that were kept, when it was cut down. */
		kept?: string[];
	}[];
};

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Keep the listed paths of a JSON value and nothing else. */
function reduce(value: unknown, paths: string[][]): unknown {
	if (Array.isArray(value)) {
		const next = paths
			.filter(([head]) => head === "*")
			.map(([, ...rest]) => rest);
		return value.map((item) => reduce(item, next));
	}
	if (!isObject(value)) return value;
	const result: Record<string, unknown> = {};
	for (const [key, item] of Object.entries(value)) {
		const next = paths
			.filter(([head]) => head === key)
			.map(([, ...rest]) => rest);
		if (next.length === 0) continue;
		result[key] = next.some((rest) => rest.length === 0)
			? item
			: reduce(item, next);
	}
	return result;
}

function keepHeaders(headers: HeaderMap): HeaderMap {
	const result: HeaderMap = {};
	for (const name of keptHeaders) {
		const value = headers[name];
		if (value !== undefined) result[name] = value;
	}
	return result;
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
	try {
		return JSON.parse(await readFile(file, "utf8")) as T;
	} catch {
		return fallback;
	}
}

const slugOf = (service: string, name: string) =>
	`${service}-${name}`
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

function readArguments(argv: string[]): {
	entries: { service: RegistryService; name: string }[];
	replace: boolean;
} {
	const usage =
		"usage: node scripts/record-registries.ts [--replace] <service>:<name>...";
	const entries: { service: RegistryService; name: string }[] = [];
	let replace = false;
	for (const word of argv) {
		if (word === "--replace") {
			replace = true;
			continue;
		}
		const colon = word.indexOf(":");
		const service = registryServices.find(
			(candidate) => candidate === word.slice(0, colon),
		);
		if (colon < 0 || service === undefined) throw new Error(usage);
		entries.push({ service, name: word.slice(colon + 1) });
	}
	if (entries.length === 0) throw new Error(usage);
	return { entries, replace };
}

async function main(): Promise<void> {
	const { entries, replace } = readArguments(process.argv.slice(2));
	const folder = fileURLToPath(
		new URL("../fixtures/registries/", import.meta.url),
	);
	await mkdir(folder, { recursive: true });
	const index = await readJson<FixtureIndex>(join(folder, "index.json"), {});
	const meta = await readJson<RegistriesMeta>(join(folder, "meta.json"), {
		entries: [],
	});
	const transport = nodeTransport();
	let lastAsked = 0;
	for (const { service, name } of entries) {
		const url = registryAddress(service, name);
		const before = index[url];
		if (before !== undefined && !replace) {
			throw new Error(
				`${url} is already recorded (--replace records it again)`,
			);
		}
		const wait = lastAsked + gapMs - Date.now();
		if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
		lastAsked = Date.now();
		const result = await transport.get(url, {
			headers: { accept: "application/json" },
		});
		if (!result.readable)
			throw new Error(`${url}: ${JSON.stringify(result.why)}`);
		if (result.truncated) throw new Error(`${url}: the answer was cut`);
		const found = result.status === 200;
		const body = found
			? JSON.stringify(
					reduce(
						JSON.parse(result.body),
						kept[service].map((path) => path.split(".")),
					),
				)
			: result.body.slice(0, 1000);
		const file = before ?? `${slugOf(service, name)}.json`;
		const recorded: Recorded = {
			url,
			status: result.status,
			headers: keepHeaders(result.headers),
			body,
		};
		await writeFile(
			join(folder, file),
			`${JSON.stringify(recorded, null, 2)}\n`,
		);
		index[url] = file;
		meta.entries = meta.entries.filter((entry) => entry.file !== file);
		meta.entries.push({
			file,
			service,
			name,
			url: registryPage(service, name),
			status: result.status,
			recordedAt: new Date().toISOString(),
			...(found ? { kept: kept[service] } : {}),
		});
		console.log(`${result.status} ${url} -> ${file}`);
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
