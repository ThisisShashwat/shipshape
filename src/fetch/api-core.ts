import type { Fact, Source, Why } from "../model/fact.ts";
import type { RateLimit } from "../model/github.ts";
import { type HeaderMap, type Transport, whyFromStatus } from "./transport.ts";

/** A rate limit as a host's own headers state it, with the reset as a time. */
export type HeaderRateLimit = {
	limit: number;
	remaining: number;
	resetAt: Date;
};

/** What a code host's API answered: the body, or why it could not be used. */
export type Answered = {
	ok: true;
	status: number;
	body: string;
	/** The body as it came, for a binary read. */
	bytes?: Uint8Array;
	headers: HeaderMap;
	truncated: boolean;
};
export type Reply = Answered | { ok: false; why: Why; status?: number };

export type ApiCoreOptions = {
	/** The host as a person knows it, for the reasons that name it: `GitHub`, `GitLab`. */
	hostName: string;
	/** The clock, for `readAt` and for a retry-after reset time (tests fix it). */
	now?: () => Date;
	/** Requests to addresses under this one count against the host's rate limit and are read for it. */
	apiBase: string;
	/** What the host calls its rate-limit headers: `x-ratelimit-` (GitHub), `ratelimit-` (GitLab); none for a host that sends none. */
	ratePrefix?: string;
	/**
	 * For a host that states its limit in a form of its own, as Codeberg does in the IETF draft's
	 * (`ratelimit: "baseline";r=1999;t=600`): reads it from the headers. It is given in, not imported
	 * here, so that the reader is in the file of the host that needs it and not in every check.
	 */
	readRateLimit?: (
		headers: HeaderMap,
		now: Date,
	) => HeaderRateLimit | undefined;
	/** The `Accept` header of a JSON read. */
	accept: string;
};

export function available<T>(value: T, source: Source): Fact<T> {
	return { ok: true, value, source };
}

export function unavailable<T>(why: Why, source: Source): Fact<T> {
	return { ok: false, why, source };
}

/**
 * What every code host's client does the same way: ask the transport, read the rate-limit headers, turn
 * a status into a `Why`, parse JSON and make a `Fact` with its source. Nothing throws.
 */
export function apiCore(transport: Transport, options: ApiCoreOptions) {
	const now = options.now ?? (() => new Date());
	const notJson: Why = {
		reason: "network",
		detail: `${options.hostName} sent an answer that is not JSON`,
	};
	const notWhatAsked: Why = {
		reason: "network",
		detail: `${options.hostName} sent an answer of a kind shipshape does not read`,
	};
	let limit: RateLimit | undefined;

	function noteRateLimit(headers: HeaderMap): void {
		if (options.readRateLimit) {
			noteReadRateLimit(options.readRateLimit, headers);
			return;
		}
		if (options.ratePrefix === undefined) return;
		const fields = ["limit", "remaining", "reset"].map((name) =>
			Number(headers[`${options.ratePrefix}${name}`]),
		);
		const [total, remaining, reset] = fields;
		if (total === undefined || remaining === undefined || reset === undefined)
			return;
		if (!fields.every(Number.isFinite)) return;
		// Responses arrive in any order, and the count only falls until the window resets: a response
		// of an earlier window is ignored, and in one window the lowest count is the current one.
		if (limit !== undefined) {
			const held = Date.parse(limit.resetAt);
			if (reset * 1000 < held) return;
			if (reset * 1000 === held && limit.remaining < remaining) return;
		}
		limit = {
			limit: total,
			remaining,
			resetAt: new Date(reset * 1000).toISOString(),
			...(options.hostName === "GitHub" ? {} : { service: options.hostName }),
		};
	}

	/** What is left of the limit, in seconds until it resets: a response of an earlier window is ignored, and the lowest count in a window is the current one. */
	function noteReadRateLimit(
		readRateLimit: NonNullable<ApiCoreOptions["readRateLimit"]>,
		headers: HeaderMap,
	): void {
		const read = readRateLimit(headers, now());
		if (read === undefined) return;
		if (limit !== undefined) {
			const held = Date.parse(limit.resetAt);
			const newWindow = read.resetAt.getTime() > held + 1000;
			if (!newWindow && limit.remaining < read.remaining) return;
		}
		limit = {
			limit: read.limit,
			remaining: read.remaining,
			resetAt: read.resetAt.toISOString(),
			...(options.hostName === "GitHub" ? {} : { service: options.hostName }),
		};
	}

	/**
	 * A host that answers 429 says when to come back, and its headers need not say how many requests
	 * are left (GitLab's general limit on an address sends none: a real answer said 472 of 500 left
	 * and, one request later, refused until the next hour). The state then follows the refusal, so a
	 * report does not say requests are left when none will be answered. With no count known yet
	 * there is nothing to correct.
	 */
	function noteUsedUp(resetAt: string | undefined): void {
		if (limit === undefined || resetAt === undefined) return;
		if (Date.parse(resetAt) < Date.parse(limit.resetAt)) return;
		limit = { ...limit, remaining: 0, resetAt };
	}

	function source(label: string, url: string): Source {
		return { label, url, readAt: now().toISOString() };
	}

	async function call(
		url: string,
		accept = options.accept,
		maxBytes?: number,
		binary = false,
	): Promise<Reply> {
		const headers = { accept };
		const result = await transport.get(url, {
			headers,
			...(maxBytes === undefined ? {} : { maxBytes }),
			...(binary ? { binary } : {}),
		});
		if (!result.readable) return { ok: false, why: result.why };
		if (url.startsWith(`${options.apiBase}/`)) noteRateLimit(result.headers);
		if (result.status >= 200 && result.status < 300) {
			return {
				ok: true,
				status: result.status,
				body: result.body,
				...(result.bytes === undefined ? {} : { bytes: result.bytes }),
				headers: result.headers,
				truncated: result.truncated,
			};
		}
		const why = whyFromStatus(
			result.status,
			result.headers,
			now().getTime(),
		) ?? {
			reason: "network",
			detail: `${options.hostName} answered ${result.status}`,
		};
		if (why.reason === "rate-limited") noteUsedUp(why.resetAt);
		// A reason names the service only when it is not GitHub, whose limit is what a reader assumes.
		const named =
			why.reason === "rate-limited" && options.hostName !== "GitHub"
				? { ...why, service: options.hostName }
				: why;
		return { ok: false, why: named, status: result.status };
	}

	/** The JSON of an answer, or why it cannot be used. */
	function parse(reply: Answered): { value: unknown } | { why: Why } {
		if (reply.truncated) return { why: { reason: "too-large" } };
		try {
			return { value: JSON.parse(reply.body) };
		} catch {
			return { why: notJson };
		}
	}

	/** Read one address as JSON and turn it into a fact with `read`. `onStatus` can answer a status itself. */
	async function readFact<T>(
		src: Source,
		url: string,
		read: (json: unknown) => T | undefined,
		onStatus?: (status: number) => T | undefined,
	): Promise<Fact<T>> {
		const reply = await call(url);
		if (!reply.ok) {
			const answer =
				reply.status === undefined ? undefined : onStatus?.(reply.status);
			return answer === undefined
				? unavailable(reply.why, src)
				: available(answer, src);
		}
		const parsed = parse(reply);
		if ("why" in parsed) return unavailable(parsed.why, src);
		const value = read(parsed.value);
		return value === undefined
			? unavailable(notWhatAsked, src)
			: available(value, src);
	}

	return {
		now,
		notWhatAsked,
		rateLimit: (): RateLimit | undefined => limit,
		source,
		call,
		parse,
		readFact,
	};
}

export type ApiCore = ReturnType<typeof apiCore>;
