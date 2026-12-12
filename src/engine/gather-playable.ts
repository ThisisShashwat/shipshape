import { isNonPublicHost } from "../analyse/host.ts";
import { isItch, summarisePage } from "../analyse/page.ts";
import { parseWebUrl } from "../analyse/url.ts";
import { getPage, probeUrl } from "../fetch/probe.ts";
import { whyFromStatus } from "../fetch/transport.ts";
import type { WebUrlProblem } from "../model/code-url.ts";
import type { Fact, Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { PageFacts, PageText, ProbeFacts } from "../model/playable.ts";
import type { Submission } from "../model/submission.ts";
import { at, type Reader, readElsewhere } from "./reader.ts";
import { unavailable } from "./unavailable.ts";

const problemText: Record<WebUrlProblem, string> = {
	empty: "no Playable URL was given",
	"missing-scheme": "the Playable URL has no https:// in front of it",
	"unsupported-scheme": "the Playable URL is not an http or https link",
	"not-a-url": "the Playable URL is not a web address",
};

const notPublic =
	"the Playable URL is a local or private address, which only works on one computer";

/**
 * The address to ask for the Playable URL, or why it is not asked. Nothing is requested for text
 * that is no web address or for an address only one computer can reach: asking would test the
 * reader's own network, not the project.
 */
function target(text: string): { url: string } | { why: Why } {
	const parsed = parseWebUrl(text);
	if (!parsed.ok) {
		return {
			why: { reason: "invalid-link", detail: problemText[parsed.problem] },
		};
	}
	if (isNonPublicHost(parsed.value.host)) {
		return { why: { reason: "invalid-link", detail: notPublic } };
	}
	return { url: parsed.value.url.href };
}

/**
 * Ask the Playable URL how it answers: the status, redirects and time to the first byte. It is
 * started first and runs beside the repository reads, because it uses none of GitHub's quota.
 */
export function readProbe(
	reader: Reader,
	submission: Submission,
): Promise<Fact<ProbeFacts>> {
	const here = at("Playable URL", submission.playableUrl);
	const found = target(submission.playableUrl);
	if ("why" in found) {
		return Promise.resolve(unavailable(found.why, here, reader.now));
	}
	return readElsewhere(reader, () =>
		probeUrl(reader.transport, found.url, { now: reader.now }),
	);
}

/**
 * Why an itch.io page that answered with an error cannot be read as a game page: itch.io turns a
 * program away with 429, and a page that says "slow down" is not a game page that lists no download
 * and no browser version. Other hosts keep their error pages (a challenge page is how a bot
 * protection is seen).
 */
function itchRefusal(text: PageText): Why | undefined {
	if (!isItch(text.url) || text.status < 400) return undefined;
	const why = whyFromStatus(text.status, text.headers);
	if (why === undefined) {
		return { reason: "network", detail: `itch.io answered ${text.status}` };
	}
	return why.reason === "rate-limited" ? { ...why, service: "itch.io" } : why;
}

function withSummary(fact: Fact<PageText>): Fact<PageFacts> {
	if (!fact.ok) return fact;
	const text = fact.value;
	const refusal = itchRefusal(text);
	if (refusal !== undefined) {
		return { ok: false, why: refusal, source: fact.source };
	}
	const value: PageFacts = {
		url: text.url,
		status: text.status,
		truncated: text.truncated,
		...summarisePage(text),
		...(text.contentType === undefined
			? {}
			: { contentType: text.contentType }),
	};
	return { ok: true, value, source: fact.source };
}

/**
 * Read the Playable URL's page, but only when the probe could read an answer: a site the probe
 * could not reach, or a browser that may not read it, gives a page fact that says so.
 */
export function readPage(
	reader: Reader,
	submission: Submission,
	probe: Fact<ProbeFacts>,
): Promise<Fact<PageFacts>> {
	const here = at("Playable URL page", submission.playableUrl);
	if (!probe.ok) {
		return Promise.resolve(unavailable(probe.why, here, reader.now));
	}
	if (!probe.value.readable) {
		return Promise.resolve(unavailable(probe.value.why, here, reader.now));
	}
	const found = target(submission.playableUrl);
	if ("why" in found) {
		return Promise.resolve(unavailable(found.why, here, reader.now));
	}
	return readElsewhere(reader, async () =>
		withSummary(
			await getPage(reader.transport, found.url, { now: reader.now }),
		),
	);
}

/** The facts of the Playable URL: the probe, and the page when a rule that applies needs it. */
export async function playableFacts(
	reader: Reader,
	submission: Submission,
	probing: Promise<Fact<ProbeFacts>>,
	wantPage: boolean,
): Promise<Pick<Facts, "playable" | "page">> {
	const playable = await probing;
	if (!wantPage) return { playable };
	return { playable, page: await readPage(reader, submission, playable) };
}
