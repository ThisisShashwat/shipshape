import { findHostEntry } from "../analyse/host.ts";
import {
	protectionInHeaders,
	protectionOfPage,
} from "../analyse/protection.ts";
import { signInSign } from "../analyse/sign-in.ts";
import { decodedPath } from "../analyse/url.ts";
import {
	shareLinkHosts,
	webDisallowed,
	webSlowStart,
} from "../catalogue/hosts.ts";
import { startSeconds } from "../catalogue/thresholds.ts";
import { whyText } from "../catalogue/why-text.ts";
import type { Fact, Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { ProbeFacts } from "../model/playable.ts";
import type { Check, CheckContext } from "./context.ts";
import { playableTarget, stepAside } from "./playable-url.ts";
import { excerpt } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

type Probe = Fact<ProbeFacts>;
type Answered = Extract<ProbeFacts, { readable: true }>;

const label = "The probe of the Playable URL";
const browser = (facts: Facts) => facts.environment.transport === "browser";

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} seconds`;

/** What the probe saw, as evidence a person can follow: the address that answered, the status, the time. */
function answerEvidence(probe: Probe, answer: Answered): Evidence[] {
	return [
		{
			label: "Final address",
			value: answer.url,
			url: answer.url,
			source: probe.source,
		},
		{ label: "Status", value: String(answer.status) },
		...(answer.contentType === undefined
			? []
			: [{ label: "Content type", value: answer.contentType }]),
		{
			label: "Time to the first byte",
			value: seconds(answer.timing.firstByteMs),
		},
		...(answer.redirects.length > 0
			? [
					{
						label: "Redirects",
						value: answer.redirects
							.map((hop) => `${hop.status} ${hop.url}`)
							.join(", then "),
					},
				]
			: []),
	];
}

/** The signs of a bot-protection page in the headers of the probe and in the page, read or not. */
function protectionSigns(facts: Facts, answer: Answered): string[] {
	return [
		...new Set([
			...protectionInHeaders(answer.headers),
			...protectionOfPage(facts.page),
		]),
	];
}

const probeEvidence = (probe: Probe): Evidence => ({
	label: "Playable URL",
	value: excerpt(probe.source.url),
	url: probe.source.url,
	source: probe.source,
});

/**
 * What itch.io's own data says about the game, when a browser could not read the page (itch.io's
 * pages are out of a browser's reach but this data is not): the game exists, or the address names no
 * game or no creator. Nothing about what the page offers is known from it.
 */
function itchListingOutcome(facts: Facts, probe: Probe): Outcome | undefined {
	const { listing } = facts;
	if (listing === undefined || !listing.ok) return undefined;
	const { value } = listing;
	const evidence: Evidence[] = [
		probeEvidence(probe),
		{
			label: "itch.io's data for the game",
			value: value.found
				? `"${value.title}"${value.price === undefined ? "" : `, price ${value.price}`}`
				: `no ${value.missing} of that name`,
			url: listing.source.url,
			source: listing.source,
		},
	];
	if (value.found) {
		return {
			kind: "met",
			summary: `itch.io has this game ("${value.title}"), so its page exists. This browser cannot read itch.io's pages, so what the page offers (a browser version, downloads) is not checked here.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary:
			value.missing === "game"
				? "itch.io has no game at this address: the name of the game in the link may be misspelt, or its page may not be published yet."
				: "itch.io has no creator by the name in this link (the part before .itch.io), so there is no page there.",
		evidence,
	};
}

const playReachable: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const probe = gathered(facts.playable, label);
	if (!probe.ok || !probe.value.readable) {
		const listed = itchListingOutcome(facts, probe);
		if (listed !== undefined) return listed;
	}
	if (!probe.ok) {
		const { why } = probe;
		if (why.reason === "browser-unreachable") {
			return {
				kind: "unavailable",
				why,
				summary:
					"This browser could not reach the link, which does not mean the site is down: a site can refuse a browser's request and still work for everyone else, and a network or an extension can block it. Open the link to see, or run the command line check, which asks the way a program does.",
				evidence: [probeEvidence(probe)],
			};
		}
		const failure = why.reason === "network" || why.reason === "timeout";
		if (!failure || browser(facts)) {
			return browser(facts) && failure
				? {
						kind: "unavailable",
						why,
						summary:
							"This browser could not connect to the link. Offline, a wrong address, a blocked request and an http link from an https page all look the same from here: open the link to see.",
						evidence: [probeEvidence(probe)],
					}
				: unreadable("The Playable URL", probe);
		}
		return {
			kind: "notMet",
			summary: `The link could not be reached: ${whyText(why)}.`,
			evidence: [probeEvidence(probe)],
		};
	}
	if (!probe.value.readable) {
		return {
			kind: "unavailable",
			why: probe.value.why,
			summary:
				"The site answered, but this browser may not read what it said: open the link to see what it shows.",
			evidence: [probeEvidence(probe)],
		};
	}
	const answer = probe.value;
	const evidence = answerEvidence(probe, answer);
	const signs = protectionSigns(facts, answer);
	if (signs.length > 0) {
		return {
			kind: "unavailable",
			why: { reason: "bot-protection", detail: signs.join("; ") },
			summary: `A bot-protection page answered (${signs[0]}). A person's browser may pass it and shipshape cannot, so open the link to see.`,
			evidence: [...evidence, { label: "Protection", value: signs.join("; ") }],
		};
	}
	return judgeStatus(answer, evidence);
};

/**
 * Whether the probe showed the Playable URL is dead: what `PLAY-REACHABLE` fails (a 404, a 5xx, a
 * server that turns the request down, a site a program could not connect to). A site that refused
 * a program, answered with a protection page, or could not be read in a browser is not shown dead.
 * Other rules use this to avoid counting a dead link as a way to run the project.
 */
export const linkIsDead = (context: CheckContext): boolean =>
	playReachable(context).kind === "notMet";

function judgeStatus(answer: Answered, evidence: Evidence[]): Outcome {
	const { status } = answer;
	if (status >= 200 && status <= 299) {
		return {
			kind: "met",
			summary: `The link loads (status ${status}, first byte after ${seconds(answer.timing.firstByteMs)}).`,
			evidence,
		};
	}
	if (status === 401 || status === 403 || status === 429) {
		return {
			kind: "unavailable",
			why: { reason: "forbidden" },
			summary: `The site refused the request (status ${status}). That may be a sign-in wall, or a site that turns away programs while letting people in: open the link in a private window to see.`,
			evidence,
		};
	}
	const words =
		status === 404 || status === 410
			? "no page there"
			: status >= 500
				? "the server has a problem"
				: status >= 300 && status <= 399
					? "it redirects without saying where"
					: "the server turned the request down";
	return {
		kind: "notMet",
		summary: `The link answers with status ${status}: ${words}.`,
		evidence,
	};
}

/** The addresses a redirect led to: every hop after the first, and the final address. */
function redirectTargets(answer: Answered): string[] {
	if (answer.redirects.length === 0) return [];
	return [...answer.redirects.slice(1).map((hop) => hop.url), answer.url];
}

const sharingHints: Record<string, string> = {
	"Google Drive": "set sharing to 'anyone with the link'",
	"Google Docs": "set sharing to 'anyone with the link'",
	Dropbox: "create a shared link that anyone can open",
	OneDrive: "share it with 'anyone with the link'",
	Notion: "turn on 'share to web'",
};

function sharingHint(host: string, path: string): string {
	const entry = findHostEntry({ host, path }, shareLinkHosts);
	if (!entry) return "not a file-sharing host";
	const how = sharingHints[entry.label];
	return `${entry.label} link: ${how ?? "check that anyone with the link can open it"}`;
}

const playPublic: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const probe = gathered(facts.playable, label);
	const address = target.web.url.href;
	const hint = (more: string) =>
		`${sharingHint(target.web.host, decodedPath(target.web.url))}; ${more}`;
	const ask = (more: string): Outcome => ({
		kind: "needsPerson",
		summary:
			"Open the link in a private window: does it open for anyone, without signing in or asking for access?",
		evidence: [
			{ label: "The link (opens in a new tab)", value: address, url: address },
			{ label: "A sharing hint for known hosts", value: hint(more) },
		],
	});
	if (!probe.ok) {
		return ask(`the link could not be read here (${whyText(probe.why)})`);
	}
	if (!probe.value.readable) {
		return ask("this browser cannot see where the link ends up");
	}
	const answer = probe.value;
	const evidence = answerEvidence(probe, answer);
	if (answer.status === 401) {
		return {
			kind: "notMet",
			summary:
				"The link answers 401: it asks for a sign-in before it shows anything.",
			evidence,
		};
	}
	const wall = redirectTargets(answer)
		.map(signInSign)
		.find((sign) => sign !== undefined);
	if (wall !== undefined) {
		return {
			kind: "notMet",
			summary: `The link sends visitors to ${wall}: it asks for a sign-in.`,
			evidence,
		};
	}
	const signs = protectionSigns(facts, answer);
	if (signs.length > 0) {
		return ask(
			`a bot-protection page answered (${signs[0]}), so shipshape could not open the link itself`,
		);
	}
	return ask(
		answer.status === 403
			? "the site answered 403, which may be a sign-in wall or a site that turns away programs"
			: `no sign-in wall was seen (status ${answer.status})`,
	);
};

const hostWebDisallowed: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const probe = gathered(facts.playable, label);
	const typed = {
		host: target.web.host,
		path: decodedPath(target.web.url),
	};
	const final =
		probe.ok && probe.value.readable ? new URL(probe.value.url) : undefined;
	const where = final
		? [
				{ at: "link", ...typed },
				{
					at: "final address",
					host: final.hostname,
					path: decodedPath(final),
				},
			]
		: [{ at: "link", ...typed }];
	for (const place of where) {
		const entry = findHostEntry(place, webDisallowed);
		if (entry) {
			return {
				kind: "notMet",
				summary: `The ${place.at} is on ${entry.label} (${place.host}), which is not accepted for a web project.`,
				evidence: [
					{ label: "Host", value: place.host },
					{
						label: "Hosts the guidelines suggest",
						value:
							"Hack Club Nest, Railway or Vercel (GitHub Pages or Netlify for a static site)",
					},
				],
			};
		}
	}
	return {
		kind: "met",
		summary: `${typed.host} is not Streamlit or Render.`,
		evidence: [
			{ label: "Host", value: typed.host },
			{
				label: "Redirects",
				value: final
					? `checked the final address too (${final.hostname})`
					: "not seen: only the link as typed was checked",
			},
		],
	};
};

/** How long the first byte took, as the probe measured it. */
type Measured =
	| { kind: "ms"; ms: number }
	/** The command line gave up waiting. */
	| { kind: "timeout" }
	| { kind: "none"; why: Why };

function measured(probe: Probe): Measured {
	if (!probe.ok) {
		return probe.why.reason === "timeout"
			? { kind: "timeout" }
			: { kind: "none", why: probe.why };
	}
	if (probe.value.readable) {
		return { kind: "ms", ms: probe.value.timing.firstByteMs };
	}
	return probe.value.timing
		? { kind: "ms", ms: probe.value.timing.firstByteMs }
		: { kind: "none", why: probe.value.why };
}

const hostWebSlow: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const probe = gathered(facts.playable, label);
	const time = measured(probe);
	if (time.kind === "none") {
		return unreadable("The Playable URL", {
			why: time.why,
			source: probe.source,
		});
	}
	const sleeps = findHostEntry(
		{ host: target.web.host, path: decodedPath(target.web.url) },
		webSlowStart,
	);
	const evidence: Evidence[] = [
		{
			label: "Time to the first byte",
			value:
				time.kind === "timeout"
					? `no answer within ${startSeconds.failAt} seconds`
					: seconds(time.ms),
		},
		{
			label: "Measured",
			value: browser(facts)
				? "once, from this browser, so it includes your own network"
				: "once, from the command line",
		},
		...(sleeps
			? [{ label: "Host", value: `${sleeps.label} (${target.web.host})` }]
			: []),
	];
	const took = time.kind === "timeout" ? undefined : time.ms / 1000;
	if (took === undefined || took > startSeconds.failAt) {
		const words =
			took === undefined
				? `The site did not answer within ${startSeconds.failAt} seconds.`
				: `The site took ${seconds(time.kind === "ms" ? time.ms : 0)} to answer, more than ${startSeconds.failAt} seconds.`;
		return browser(facts)
			? {
					kind: "borderline",
					summary: `${words} That was measured from a browser, so it is a warning only: a reviewer on a faster network may not wait as long.`,
					evidence,
				}
			: {
					kind: "notMet",
					summary: `${words} A reviewer who arrives after the host has gone to sleep waits that long.`,
					evidence,
				};
	}
	const short = seconds(time.kind === "ms" ? time.ms : 0);
	if (took >= startSeconds.warnAt) {
		return {
			kind: "borderline",
			summary: `The site took ${short} to answer: slow, though inside ${startSeconds.failAt} seconds. This is one measurement, and a second visit may be faster.`,
			evidence,
		};
	}
	if (sleeps) {
		return {
			kind: "borderline",
			summary: `The site answered in ${short}, but ${sleeps.label} puts free sites to sleep, so the first visit after a quiet spell can take much longer than this one.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `The site answered in ${short}.`,
		evidence,
	};
};

export const playableProbeChecks: Record<string, Check> = {
	"PLAY-REACHABLE": playReachable,
	"PLAY-PUBLIC": playPublic,
	"HOST-WEB-DISALLOWED": hostWebDisallowed,
	"HOST-WEB-SLOW": hostWebSlow,
};
