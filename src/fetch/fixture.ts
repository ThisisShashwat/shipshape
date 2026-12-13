import type { Why } from "../model/fact.ts";
import type {
	GetOptions,
	GetResult,
	HeaderMap,
	ImageResult,
	ProbeResult,
	Redirect,
	Timing,
	Transport,
} from "./transport.ts";
import { whyFromStatus } from "./transport.ts";

/** One recorded response: the content of one file of a fixture folder. */
export type Recorded = {
	url: string;
	status: number;
	/** Only the allow-listed headers were kept (see `scripts/record-fixture.ts`). */
	headers: HeaderMap;
	body?: string;
	/** An image or other binary body. */
	bodyBase64?: string;
	/** The address that answered, when the request was redirected, and the chain. */
	finalUrl?: string;
	redirects?: Redirect[];
	timing?: Timing;
	truncated?: boolean;
	/** Replays a failure instead of an answer. */
	error?: Why;
};

/** `index.json`: the address of each recorded request, and the file that holds its response. */
export type FixtureIndex = Record<string, string>;

/** `meta.json`: what was recorded, when, and what was cut. */
export type FixtureMeta = {
	repository: string;
	license: string;
	/** True for the project's own repository: recorded without a license check (see NOTICE.md). */
	own?: boolean;
	recordedAt: string;
	/** Bodies that were cut when recorded, so a reader knows they are partial. */
	trimmed: {
		file: string;
		keptCharacters: number;
		originalCharacters: number;
	}[];
	/** Files cut to the fields the rules read (commits of an own recording keep no names). */
	reduced?: string[];
	/** The pictures the README shows from a web address, recorded with `scripts/record-readme-pictures.ts` (`12-picture-*` files). */
	pictures?: { file: string; recordedAt: string }[];
	/** The detail of the newest commits and the comparisons since a date, recorded with `scripts/record-changes.ts` (`13-commit-*` and `14-since-*` files). */
	changes?: { recordedAt: string; commits: number; since: string[] };
};

/** Reads one file of a fixture folder (lazily, so a test pays only for what it asks). */
export type FixtureReader = (file: string) => Promise<string>;

const noTiming: Timing = { firstByteMs: 0, totalMs: 0 };

/**
 * A transport that answers from recorded responses. A request nobody recorded is an error that
 * fails the test, and is also listed in `unrecorded`, so a gatherer that catches errors still
 * cannot hide it.
 */
export class FixtureTransport implements Transport {
	readonly kind: "browser" | "node";
	/** Every address asked for, in order. */
	readonly requested: string[] = [];
	/** The addresses asked for that have no recording. */
	readonly unrecorded: string[] = [];

	constructor(
		private readonly index: FixtureIndex,
		private readonly read: FixtureReader,
		kind: "browser" | "node" = "node",
	) {
		this.kind = kind;
	}

	/** A fixture held in memory: each recording is found by its own `url`. */
	static fromRecordings(
		recordings: readonly Recorded[],
		kind: "browser" | "node" = "node",
	): FixtureTransport {
		const files = new Map<string, string>();
		const index: FixtureIndex = {};
		for (const [position, recorded] of recordings.entries()) {
			index[recorded.url] = `${position}.json`;
			files.set(`${position}.json`, JSON.stringify(recorded));
		}
		return new FixtureTransport(
			index,
			async (file) => files.get(file) ?? "",
			kind,
		);
	}

	async get(url: string, options: GetOptions = {}): Promise<GetResult> {
		const recorded = await this.lookup(url);
		if (recorded.error) return { readable: false, why: recorded.error };
		return {
			readable: true,
			url: recorded.finalUrl ?? recorded.url,
			status: recorded.status,
			headers: recorded.headers,
			...(options.binary
				? { body: "", bytes: bytesOf(recorded) }
				: { body: recorded.body ?? "" }),
			truncated: recorded.truncated ?? false,
			redirects: recorded.redirects ?? [],
			timing: recorded.timing ?? noTiming,
		};
	}

	async probe(url: string): Promise<ProbeResult> {
		const recorded = await this.lookup(url);
		if (recorded.error)
			return { readable: false, why: recorded.error, answered: false };
		return {
			readable: true,
			url: recorded.finalUrl ?? recorded.url,
			status: recorded.status,
			headers: recorded.headers,
			redirects: recorded.redirects ?? [],
			timing: recorded.timing ?? noTiming,
		};
	}

	async loadImage(url: string): Promise<ImageResult> {
		const recorded = await this.lookup(url);
		if (recorded.error) return { kind: "failed", why: recorded.error };
		if (recorded.status < 200 || recorded.status > 299) {
			const why = whyFromStatus(recorded.status, recorded.headers) ?? {
				reason: "network",
				detail: `the server answered ${recorded.status}`,
			};
			return { kind: "failed", why };
		}
		const image: ImageResult = {
			kind: "bytes",
			url: recorded.finalUrl ?? recorded.url,
			status: recorded.status,
			bytes: bytesOf(recorded),
		};
		const contentType = recorded.headers["content-type"];
		if (contentType !== undefined) image.contentType = contentType;
		return image;
	}

	private async lookup(url: string): Promise<Recorded> {
		this.requested.push(url);
		const file = this.index[url];
		if (file === undefined) {
			this.unrecorded.push(url);
			throw new Error(`FixtureTransport: no recorded response for ${url}`);
		}
		return JSON.parse(await this.read(file)) as Recorded;
	}
}

function bytesOf(recorded: Recorded): Uint8Array {
	if (recorded.bodyBase64 !== undefined) {
		return Uint8Array.from(atob(recorded.bodyBase64), (char) =>
			char.charCodeAt(0),
		);
	}
	return new TextEncoder().encode(recorded.body ?? "");
}
