import type { Fact, Source, Why } from "../model/fact.ts";
import type { RegistryFacts, RegistryService } from "../model/registry.ts";
import {
	type RegistryDetails,
	readCrate,
	readDockerHub,
	readFirefoxAddon,
	readModrinth,
	readNpm,
	readPypi,
} from "./registries-read.ts";
import { type Transport, whyFromStatus } from "./transport.ts";

export type RegistryOptions = {
	/** The clock, for `readAt` and a `Retry-After` reset time (tests fix it). */
	now?: () => Date;
	/** Waits before a request that comes too soon after the last one to the same site (tests replace it). */
	sleep?: (ms: number) => Promise<void>;
};

type ServiceDefinition = {
	/** What a person calls it, for a fact's source and a rate-limit reason. */
	label: string;
	host: string;
	/** The API address for one name. */
	address(name: string): string;
	/** The page a person opens to look at the entry themselves. */
	page(name: string): string;
	/** Statuses besides 200 that are an answer ("not there", "not public") and not a failure to read. */
	answers: readonly number[];
	/** The shortest time between two requests to the host, which the site asks for. */
	gapMs: number;
	read(json: unknown): RegistryDetails | undefined;
};

const encode = encodeURIComponent;

/** `@scope/name` is written `@scope%2Fname` in the registry's address. */
const npmPath = (name: string): string =>
	name.startsWith("@") && name.includes("/")
		? `@${name.slice(1).split("/").map(encode).join("%2F")}`
		: encode(name);

/** `namespace/name` of an image; one word is an official image of the `library` namespace. */
function imageParts(name: string): [string, string] {
	const slash = name.indexOf("/");
	return slash < 0
		? ["library", name]
		: [name.slice(0, slash), name.slice(slash + 1)];
}

const services: Record<RegistryService, ServiceDefinition> = {
	npm: {
		label: "the npm registry",
		host: "registry.npmjs.org",
		address: (name) => `https://registry.npmjs.org/${npmPath(name)}/latest`,
		page: (name) => `https://www.npmjs.com/package/${name}`,
		answers: [404],
		gapMs: 0,
		read: readNpm,
	},
	pypi: {
		label: "PyPI",
		host: "pypi.org",
		address: (name) => `https://pypi.org/pypi/${encode(name)}/json`,
		page: (name) => `https://pypi.org/project/${encode(name)}/`,
		answers: [404],
		gapMs: 0,
		read: readPypi,
	},
	crates: {
		label: "crates.io",
		host: "crates.io",
		address: (name) => `https://crates.io/api/v1/crates/${encode(name)}`,
		page: (name) => `https://crates.io/crates/${encode(name)}`,
		answers: [404],
		// crates.io asks for at most one request a second.
		gapMs: 1000,
		read: readCrate,
	},
	"firefox-addons": {
		label: "Firefox Add-ons",
		host: "addons.mozilla.org",
		address: (name) =>
			`https://addons.mozilla.org/api/v5/addons/addon/${encode(name)}/`,
		page: (name) => `https://addons.mozilla.org/firefox/addon/${encode(name)}/`,
		// An add-on that is not public answers 401 or 403: "not public" is the finding.
		answers: [401, 403, 404],
		gapMs: 0,
		read: readFirefoxAddon,
	},
	modrinth: {
		label: "Modrinth",
		host: "api.modrinth.com",
		address: (name) => `https://api.modrinth.com/v2/project/${encode(name)}`,
		page: (name) => `https://modrinth.com/project/${encode(name)}`,
		answers: [404],
		gapMs: 0,
		read: readModrinth,
	},
	"docker-hub": {
		label: "Docker Hub",
		host: "hub.docker.com",
		address: (name) => {
			const [namespace, image] = imageParts(name);
			return `https://hub.docker.com/v2/namespaces/${encode(namespace)}/repositories/${encode(image)}`;
		},
		page: (name) => {
			const [namespace, image] = imageParts(name);
			return namespace === "library"
				? `https://hub.docker.com/_/${encode(image)}`
				: `https://hub.docker.com/r/${encode(namespace)}/${encode(image)}`;
		},
		answers: [404],
		gapMs: 0,
		read: readDockerHub,
	},
};

/** The API address that answers for a name, and the page a person opens to see the same entry. */
export const registryAddress = (
	service: RegistryService,
	name: string,
): string => services[service].address(name);
export const registryPage = (service: RegistryService, name: string): string =>
	services[service].page(name);

const wait = (ms: number) =>
	new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * When each host may be asked next, kept for each transport: a batch that checks many projects
 * shares one transport, so the gap a site asks for holds across all of them. A request takes its
 * time slot at once, so requests that start together queue instead of arriving together.
 */
const nextSlot = new WeakMap<Transport, Map<string, number>>();

async function keepGap(
	transport: Transport,
	host: string,
	gapMs: number,
	sleep: (ms: number) => Promise<void>,
): Promise<void> {
	if (gapMs === 0) return;
	const slots = nextSlot.get(transport) ?? new Map<string, number>();
	nextSlot.set(transport, slots);
	const now = Date.now();
	const mine = Math.max(now, slots.get(host) ?? 0);
	slots.set(host, mine + gapMs);
	if (mine > now) await sleep(mine - now);
}

const notJson: Why = {
	reason: "network",
	detail: "the registry sent an answer that is not JSON",
};
const notWhatAsked: Why = {
	reason: "network",
	detail: "the registry sent an answer of a kind shipshape does not read",
};

/**
 * Ask a registry about one name. An entry that is not there is an answer (`found: false`), and so
 * is a refusal that means "not public" where the service says so; a rate limit becomes a reason
 * with the reset time from `Retry-After` (nothing is retried); everything else that is not readable
 * is an unavailable fact with its reason, a browser's refusal to read the site included.
 */
export async function getRegistry(
	transport: Transport,
	service: RegistryService,
	name: string,
	options: RegistryOptions = {},
): Promise<Fact<RegistryFacts>> {
	const now = options.now ?? (() => new Date());
	const definition = services[service];
	const url = definition.address(name);
	const source = (): Source => ({
		label: definition.label,
		url: definition.page(name),
		readAt: now().toISOString(),
	});
	const found = (status: number, details: RegistryDetails | undefined) => ({
		service,
		name,
		url,
		status,
		found: details !== undefined,
		...(details ?? { links: [] }),
	});
	await keepGap(
		transport,
		definition.host,
		definition.gapMs,
		options.sleep ?? wait,
	);
	const reply = await transport.get(url, {
		headers: { accept: "application/json" },
	});
	if (!reply.readable) return { ok: false, why: reply.why, source: source() };
	if (reply.status !== 200 && definition.answers.includes(reply.status)) {
		return {
			ok: true,
			value: found(reply.status, undefined),
			source: source(),
		};
	}
	if (reply.status !== 200) {
		const why = whyFromStatus(reply.status, reply.headers, now().getTime());
		return {
			ok: false,
			why:
				why === undefined
					? {
							reason: "network",
							detail: `${definition.label} answered ${reply.status}`,
						}
					: why.reason === "rate-limited"
						? { ...why, service: definition.label }
						: why,
			source: source(),
		};
	}
	if (reply.truncated) {
		return { ok: false, why: { reason: "too-large" }, source: source() };
	}
	let json: unknown;
	try {
		json = JSON.parse(reply.body);
	} catch {
		return { ok: false, why: notJson, source: source() };
	}
	const details = definition.read(json);
	if (details === undefined) {
		return { ok: false, why: notWhatAsked, source: source() };
	}
	return { ok: true, value: found(200, details), source: source() };
}
