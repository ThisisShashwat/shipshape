import type { Fact, Source } from "../model/fact.ts";
import type { HeaderMap, PageText, ProbeFacts } from "../model/playable.ts";
import { type Transport, whyFromStatus } from "./transport.ts";

export type PlayableReadOptions = {
	/** The clock, for `readAt` (tests fix it). */
	now?: () => Date;
	timeoutMs?: number;
};

/**
 * The response headers a probe keeps: the ones that say who answered, or why not. Everything else
 * (cookies above all) is dropped, so nothing a site set for its visitors reaches a report.
 */
const keptHeaders = [
	"content-type",
	"server",
	"cf-mitigated",
	"x-vercel-mitigated",
	"x-amzn-waf-action",
	"retry-after",
	"www-authenticate",
];

function keep(headers: HeaderMap): HeaderMap {
	const kept: HeaderMap = {};
	for (const name of keptHeaders) {
		const value = headers[name];
		if (value !== undefined) kept[name] = value;
	}
	return kept;
}

function sourceOf(label: string, url: string, now: () => Date): Source {
	return { label, url, readAt: now().toISOString() };
}

/**
 * Ask the Playable URL for its page and report how it answered: the status, the redirects, the time
 * to the first byte and a few headers. A status of 404 or 500 is an answer, kept as one; only a
 * site that could not be reached at all is an unavailable fact. A browser's opaque answer (the site
 * answered but nothing about it may be read) is a fact too, with `readable: false`.
 */
export async function probeUrl(
	transport: Transport,
	url: string,
	options: PlayableReadOptions = {},
): Promise<Fact<ProbeFacts>> {
	const now = options.now ?? (() => new Date());
	const probe = await transport.probe(
		url,
		options.timeoutMs === undefined ? {} : { timeoutMs: options.timeoutMs },
	);
	const source = sourceOf("Playable URL", url, now);
	if (probe.readable) {
		const contentType = probe.headers["content-type"];
		const value: ProbeFacts = {
			readable: true,
			url: probe.url,
			status: probe.status,
			redirects: probe.redirects,
			timing: probe.timing,
			headers: keep(probe.headers),
			...(contentType === undefined ? {} : { contentType }),
		};
		return { ok: true, value, source };
	}
	if (probe.answered) {
		const value: ProbeFacts = {
			readable: false,
			why: probe.why,
			...(probe.timing === undefined ? {} : { timing: probe.timing }),
		};
		return { ok: true, value, source };
	}
	return { ok: false, why: probe.why, source };
}

/** The most of a page that is read: an app's first page is small, and the rest is not looked at. */
export const pageBytes = 512 * 1024;

/**
 * Read the page at an address: its status and body (cut at `pageBytes`). A refusal that means "not
 * readable" (a rate limit) is an unavailable fact; any other status is an answer, so a login page
 * that says 401 is read like the 200 page it is. `summarisePage` looks into the body.
 */
export async function getPage(
	transport: Transport,
	url: string,
	options: PlayableReadOptions = {},
): Promise<Fact<PageText>> {
	const now = options.now ?? (() => new Date());
	const result = await transport.get(url, {
		headers: { accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5" },
		maxBytes: pageBytes,
		...(options.timeoutMs === undefined
			? {}
			: { timeoutMs: options.timeoutMs }),
	});
	const source = sourceOf("Playable URL page", url, now);
	if (!result.readable) return { ok: false, why: result.why, source };
	const limited = whyFromStatus(result.status, result.headers, now().getTime());
	if (limited?.reason === "rate-limited") {
		return { ok: false, why: limited, source };
	}
	const contentType = result.headers["content-type"];
	const value: PageText = {
		url: result.url,
		status: result.status,
		headers: keep(result.headers),
		body: result.body,
		truncated: result.truncated,
		...(contentType === undefined ? {} : { contentType }),
	};
	return { ok: true, value, source };
}
