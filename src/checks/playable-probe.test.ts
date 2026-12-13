import { describe, expect, it } from "vitest";
import { ruleById } from "../catalogue/index.ts";
import type { Why } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { ProbeFacts } from "../model/playable.ts";
import {
	pageOf,
	playContext,
	probeOf,
	runCheck,
	secondsTo,
} from "./playable-facts.ts";
import { linkIsDead, playableProbeChecks } from "./playable-probe.ts";
import { failed, read } from "./test-facts.ts";

// Every probe here is made up (synthetic): each holds one thing a rule looks at.
const url = "https://app.example.com/play";
const browser: Partial<Facts> = {
	environment: { transport: "browser", hasToken: false },
};

const run = (
	id: string,
	link: string,
	more: Partial<Facts>,
	types: Parameters<typeof runCheck>[3] = ["web-app"],
) => runCheck(playableProbeChecks, id, link, types, more);

const probe = (value: ProbeFacts): Partial<Facts> => ({
	playable: read(value),
});
const probeFailed = (why: Why): Partial<Facts> => ({ playable: failed(why) });
const answered = (status: number, more = {}): Partial<Facts> =>
	probe(probeOf({ status, ...more }));

describe("PLAY-REACHABLE", () => {
	const reach = (more: Partial<Facts>, link = url) =>
		run("PLAY-REACHABLE", link, more);

	it("a 2xx answer is met, with the status, content type and time as evidence", () => {
		const result = reach(
			probe(
				probeOf({
					url: "https://app.example.com/play/",
					timing: secondsTo(1.2),
					redirects: [{ url, status: 301 }],
				}),
			),
		);
		expect(result).toMatchObject({
			kind: "met",
			summary: "The link loads (status 200, first byte after 1.2 seconds).",
		});
		expect(result).toMatchObject({
			evidence: [
				{ label: "Final address", value: "https://app.example.com/play/" },
				{ label: "Status", value: "200" },
				{ label: "Content type", value: "text/html; charset=utf-8" },
				{ label: "Time to the first byte", value: "1.2 seconds" },
				{ label: "Redirects", value: `301 ${url}` },
			],
		});
	});

	it.each([
		[404, "no page there"],
		[410, "no page there"],
		[500, "the server has a problem"],
		[503, "the server has a problem"],
		[400, "turned the request down"],
		[405, "turned the request down"],
		[304, "redirects without saying where"],
	])("status %i is not met", (status, words) => {
		expect(reach(answered(status))).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(words),
		});
	});

	it.each([401, 403, 429])(
		"status %i is a refusal that needs a person: it may be a wall or a site that turns programs away",
		(status) => {
			expect(reach(answered(status))).toMatchObject({
				kind: "unavailable",
				why: { reason: "forbidden" },
				summary: expect.stringContaining("private window"),
			});
		},
	);

	it("a Cloudflare challenge in the headers needs a person, and says which service", () => {
		const result = reach(
			answered(403, {
				headers: { "cf-mitigated": "challenge", server: "cloudflare" },
			}),
		);
		expect(result).toMatchObject({
			kind: "unavailable",
			why: {
				reason: "bot-protection",
				detail: "Cloudflare (cf-mitigated: challenge)",
			},
		});
	});

	it("a challenge page found only in the page read (a 200 with a protection title) needs a person too", () => {
		const result = reach({
			...answered(200),
			page: read(
				pageOf({
					protection: [
						'Anubis (the page is titled "Making sure you\'re not a bot!")',
					],
				}),
			),
		});
		expect(result).toMatchObject({
			kind: "unavailable",
			why: { reason: "bot-protection" },
		});
	});

	it("a challenge page that answered with an error is kept in the reason the page was not read, and still needs a person", () => {
		const result = reach({
			...answered(403),
			page: failed({
				reason: "bot-protection",
				detail:
					'Cloudflare (the page is titled "Just a moment..."); Cloudflare (cf-mitigated: challenge)',
			}),
		});
		expect(result).toMatchObject({
			kind: "unavailable",
			why: {
				reason: "bot-protection",
				detail:
					'Cloudflare (the page is titled "Just a moment..."); Cloudflare (cf-mitigated: challenge)',
			},
		});
	});

	it("an error page that is not a protection page leaves the status to judge", () => {
		expect(
			reach({ ...answered(404), page: failed({ reason: "not-found" }) }),
		).toMatchObject({ kind: "notMet" });
	});

	it("a page read that found nothing does not change a 200", () => {
		expect(reach({ ...answered(200), page: read(pageOf()) }).kind).toBe("met");
	});

	it.each<[Why, string]>([
		[{ reason: "network", detail: "ENOTFOUND" }, "ENOTFOUND"],
		[{ reason: "network", detail: "ECONNREFUSED" }, "ECONNREFUSED"],
		[{ reason: "network", detail: "more than 5 redirects" }, "5 redirects"],
		[{ reason: "timeout" }, "took too long"],
	])(
		"a site that cannot be reached fails in the command line: %j",
		(why, words) => {
			expect(reach(probeFailed(why))).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(words),
			});
		},
	);

	it("in a browser, a failed request is only 'this browser could not connect': a person must look", () => {
		const result = reach({
			...browser,
			...probeFailed({ reason: "network", detail: "Failed to fetch" }),
		});
		expect(result).toMatchObject({
			kind: "unavailable",
			summary: expect.stringContaining("could not connect"),
		});
	});

	it("a browser that reached the site neither way says it may refuse browsers, not that it is down", () => {
		const result = reach({
			...browser,
			...probeFailed({ reason: "browser-unreachable" }),
		});
		expect(result).toMatchObject({
			kind: "unavailable",
			why: { reason: "browser-unreachable" },
			summary: expect.stringContaining("does not mean the site is down"),
		});
		expect(JSON.stringify(result)).toContain("refuse a browser's request");
		expect(JSON.stringify(result)).toContain("Open the link to see");
		expect(JSON.stringify(result)).toContain("command line check");
	});

	it("a browser's opaque answer is: the site answered, open it to see", () => {
		const result = reach({
			...browser,
			...probe({
				readable: false,
				why: { reason: "browser-cors" },
				timing: secondsTo(1),
			}),
		});
		expect(result).toMatchObject({
			kind: "unavailable",
			why: { reason: "browser-cors" },
			summary: expect.stringContaining("The site answered"),
		});
	});

	it("an http link a browser cannot fetch is unavailable with that reason", () => {
		expect(
			reach({
				...browser,
				...probeFailed({ reason: "browser-mixed-content" }),
			}),
		).toMatchObject({
			kind: "unavailable",
			why: { reason: "browser-mixed-content" },
		});
	});

	describe("an itch.io game, in a browser that cannot read the page", () => {
		const game = "https://someone.itch.io/thing";
		// What a browser's probe of an itch.io page gives: it answered, but nothing may be read.
		const opaque = probe({
			readable: false,
			why: { reason: "browser-cors" },
			timing: secondsTo(1),
		});
		const itch = (listing: Facts["listing"], more: Partial<Facts> = opaque) =>
			reach({ ...browser, ...more, listing }, game);

		it("a game itch.io has is met, and says what is not known from that", () => {
			const result = itch(
				read({ found: true, title: "Thing", price: "$0.00" }),
			);
			expect(result).toMatchObject({
				kind: "met",
				summary: expect.stringContaining('itch.io has this game ("Thing")'),
				evidence: [
					{ label: "Playable URL" },
					{
						label: "itch.io's data for the game",
						value: '"Thing", price $0.00',
					},
				],
			});
			expect(JSON.stringify(result)).toContain("is not checked here");
		});

		it("a game with no price in its data is met all the same", () => {
			expect(itch(read({ found: true, title: "Thing" }))).toMatchObject({
				kind: "met",
				evidence: [{}, { value: '"Thing"' }],
			});
		});

		it("a game itch.io does not have is not met: the name may be misspelt or the page not published", () => {
			expect(itch(read({ found: false, missing: "game" }))).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("no game at this address"),
				evidence: [{}, { value: "no game of that name" }],
			});
		});

		it("a creator itch.io does not have is not met either, and says which part is wrong", () => {
			expect(itch(read({ found: false, missing: "creator" }))).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining("no creator"),
				evidence: [{}, { value: "no creator of that name" }],
			});
		});

		it("decides the same when the browser could not reach the page either way", () => {
			expect(
				itch(
					read({ found: true, title: "Thing" }),
					probeFailed({ reason: "browser-unreachable" }),
				),
			).toMatchObject({ kind: "met" });
		});

		it("data that could not be read leaves the answer as it was: open the link to see", () => {
			expect(
				itch(failed({ reason: "network", detail: "itch.io is limiting" })),
			).toMatchObject({
				kind: "unavailable",
				why: { reason: "browser-cors" },
				summary: expect.stringContaining("The site answered"),
			});
		});

		it("no data asked for (a command line check) leaves the answer as it was", () => {
			expect(itch(undefined)).toMatchObject({
				kind: "unavailable",
				why: { reason: "browser-cors" },
			});
		});

		it("a page that was read decides: the data is not looked at", () => {
			expect(
				itch(read({ found: false, missing: "game" }), answered(200)),
			).toMatchObject({
				kind: "met",
				summary: expect.stringContaining("The link loads"),
			});
		});

		it("a game itch.io does not have makes the link dead for the rules that count a working link", () => {
			expect(
				linkIsDead(
					playContext(game, ["game-web"], {
						...browser,
						...opaque,
						listing: read({ found: false, missing: "game" }),
					}),
				),
			).toBe(true);
		});
	});

	it("a private address that was not asked steps aside: PLAY-NOT-LOCAL reports it", () => {
		const result = reach(
			probeFailed({ reason: "invalid-link", detail: "a private address" }),
			"http://192.168.1.2/",
		);
		expect(result.kind).toBe("notApplicable");
	});

	it.each(["", "not a link"])("no web link (%j) steps aside", (link) => {
		expect(
			reach(probeFailed({ reason: "invalid-link", detail: "x" }), link).kind,
		).toBe("notApplicable");
	});

	it("a probe that gather left out is a mistake in the rule's needs", () => {
		expect(() => reach({ playable: undefined })).toThrow(
			"add it to the rule's needs",
		);
	});
});

describe("PLAY-PUBLIC", () => {
	const pub = (more: Partial<Facts>, link = url) =>
		run("PLAY-PUBLIC", link, more);
	const labels = ruleById.get("PLAY-PUBLIC")?.question?.evidence;

	it("a 401 fails: the link asks for a sign-in", () => {
		expect(pub(answered(401))).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("401"),
		});
	});

	it.each([
		["https://accounts.google.com/v3/signin/identifier", "Google sign-in"],
		["https://login.microsoftonline.com/common/oauth2", "Microsoft sign-in"],
		["https://github.com/login?return_to=%2Fo%2Fr", "GitHub sign-in"],
		["https://myteam.auth0.com/authorize", "Auth0"],
		["https://app.example.com/login?next=/play", "a sign-in page"],
		["https://app.example.com/users/sign-in", "a sign-in page"],
		["https://app.example.com/account/signin", "a sign-in page"],
	])("a redirect to %s fails", (final, words) => {
		const result = pub(
			probe(
				probeOf({
					url: final,
					redirects: [{ url, status: 302 }],
				}),
			),
		);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(words),
		});
	});

	it("looks at every hop of a chain, not only the last", () => {
		const result = pub(
			probe(
				probeOf({
					url: "https://app.example.com/dashboard",
					redirects: [
						{ url, status: 302 },
						{ url: "https://accounts.google.com/signin", status: 302 },
					],
				}),
			),
		);
		expect(result.kind).toBe("notMet");
	});

	it.each([
		"https://app.example.com/blog-in-japan",
		"https://app.example.com/signing-day",
		"https://app.example.com/plugin/blogin",
		"https://app.example.com/catalogin",
	])("does not take %s for a sign-in page", (final) => {
		const result = pub(
			probe(probeOf({ url: final, redirects: [{ url, status: 301 }] })),
		);
		expect(result.kind).toBe("needsPerson");
	});

	it("a link that is itself a login page (no redirect) is not read as a wall: the person is asked", () => {
		const link = "https://app.example.com/login";
		expect(pub(probe(probeOf({ url: link })), link).kind).toBe("needsPerson");
	});

	it("an ordinary answer asks the question, with the evidence the catalogue names in order", () => {
		const result = pub(answered(200));
		expect(result).toMatchObject({ kind: "needsPerson" });
		if (result.kind !== "needsPerson") throw new Error("expected a question");
		expect(result.evidence.map((item) => item.label)).toEqual(labels);
		expect(result.evidence[0]).toMatchObject({ value: url, url });
		expect(result.evidence[1]?.value).toContain(
			"no sign-in wall was seen (status 200)",
		);
	});

	it("a bot-protection page asks the question and says so, instead of calling it a wall", () => {
		const result = pub(
			answered(403, { headers: { "cf-mitigated": "challenge" } }),
		);
		expect(result.kind).toBe("needsPerson");
		expect(JSON.stringify(result)).toContain(
			"a bot-protection page answered (Cloudflare (cf-mitigated: challenge))",
		);
	});

	it("a 403 asks the question and says what it may be", () => {
		const result = pub(answered(403));
		expect(result.kind).toBe("needsPerson");
		expect(JSON.stringify(result)).toContain("turns away programs");
	});

	it.each([
		[
			"https://drive.google.com/file/d/abc/view",
			"Google Drive link: set sharing to 'anyone with the link'",
		],
		["https://www.dropbox.com/s/abc/file", "Dropbox link"],
		["https://www.notion.so/page-abc", "Notion link: turn on 'share to web'"],
		["https://app.example.com/", "not a file-sharing host"],
	])("%s: the hint reads %s", (link, hint) => {
		const result = pub(answered(200), link);
		expect(result.kind).toBe("needsPerson");
		expect(JSON.stringify(result)).toContain(hint);
	});

	it("a probe that could not read still asks the question, and says it could not read", () => {
		const result = pub(probeFailed({ reason: "timeout" }));
		expect(result.kind).toBe("needsPerson");
		expect(JSON.stringify(result)).toContain("could not be read here");
	});

	it("a browser's opaque answer asks the question: it cannot see where the link ends up", () => {
		const result = pub({
			...browser,
			...probe({ readable: false, why: { reason: "browser-cors" } }),
		});
		expect(result.kind).toBe("needsPerson");
		expect(JSON.stringify(result)).toContain(
			"cannot see where the link ends up",
		);
	});

	it("no web link steps aside", () => {
		expect(pub(answered(200), "").kind).toBe("notApplicable");
	});
});

describe("HOST-WEB-DISALLOWED", () => {
	const host = (link: string, more: Partial<Facts> = answered(200)) =>
		run("HOST-WEB-DISALLOWED", link, more);

	it.each([
		"https://my-app.streamlit.app/",
		"https://share.streamlit.io/user/repo/main/app.py",
		"https://my-app.onrender.com/",
		"https://render.com/docs",
	])("%s fails, with the hosts to use instead", (link) => {
		const result = host(link, probeFailed({ reason: "timeout" }));
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("not accepted for a web project"),
		});
		expect(JSON.stringify(result)).toContain(
			"Hack Club Nest, Railway or Vercel",
		);
	});

	it("fails on the final address after a redirect, which the typed link hid", () => {
		const result = host(
			"https://short.example.com/go",
			probe(
				probeOf({
					url: "https://x.streamlit.app/",
					redirects: [{ url: "https://short.example.com/go", status: 302 }],
				}),
			),
		);
		expect(result).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("final address is on Streamlit"),
		});
	});

	it("is met on another host, and says whether redirects were seen", () => {
		const seen = host("https://o.github.io/r/", probe(probeOf()));
		expect(seen).toMatchObject({ kind: "met" });
		expect(JSON.stringify(seen)).toContain("checked the final address too");
		const unseen = host(
			"https://o.github.io/r/",
			probeFailed({ reason: "timeout" }),
		);
		expect(unseen.kind).toBe("met");
		expect(JSON.stringify(unseen)).toContain(
			"only the link as typed was checked",
		);
	});

	it("a host that only looks like one is not the host", () => {
		expect(host("https://notrender.com/").kind).toBe("met");
		expect(host("https://streamlit.app.example.com/").kind).toBe("met");
	});

	it("no web link steps aside", () => {
		expect(host("").kind).toBe("notApplicable");
	});
});

describe("HOST-WEB-SLOW", () => {
	const slow = (seconds: number, link = url, more: Partial<Facts> = {}) =>
		run("HOST-WEB-SLOW", link, {
			...probe(probeOf({ timing: secondsTo(seconds) })),
			...more,
		});

	it.each([0.3, 5, 9.9])("%f seconds is met", (seconds) => {
		expect(slow(seconds)).toMatchObject({ kind: "met" });
	});

	it.each([10, 20, 30])(
		"%f seconds is slow but inside the limit: a warning",
		(seconds) => {
			expect(slow(seconds)).toMatchObject({
				kind: "borderline",
				summary: expect.stringContaining("one measurement"),
			});
		},
	);

	it("more than 30 seconds fails in the command line", () => {
		expect(slow(30.5)).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("more than 30 seconds"),
		});
	});

	it("a site that never answered in time fails in the command line", () => {
		expect(
			run("HOST-WEB-SLOW", url, probeFailed({ reason: "timeout" })),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("did not answer within 30 seconds"),
		});
	});

	it("in a browser the time is rough and can only warn", () => {
		const result = slow(45, url, browser);
		expect(result).toMatchObject({
			kind: "borderline",
			summary: expect.stringContaining("warning only"),
		});
		const timedOut = run("HOST-WEB-SLOW", url, {
			...browser,
			...probeFailed({ reason: "timeout" }),
		});
		expect(timedOut.kind).toBe("borderline");
		expect(JSON.stringify(result)).toContain("from this browser");
	});

	it("a browser's opaque answer is timed too", () => {
		const result = run("HOST-WEB-SLOW", url, {
			...browser,
			...probe({
				readable: false,
				why: { reason: "browser-cors" },
				timing: secondsTo(12),
			}),
		});
		expect(result).toMatchObject({ kind: "borderline" });
	});

	it("an opaque answer with no time is unavailable", () => {
		expect(
			run("HOST-WEB-SLOW", url, {
				...browser,
				...probe({ readable: false, why: { reason: "browser-cors" } }),
			}),
		).toMatchObject({ kind: "unavailable", why: { reason: "browser-cors" } });
	});

	it("a failed request cannot be timed: unavailable, with the cause", () => {
		expect(
			run(
				"HOST-WEB-SLOW",
				url,
				probeFailed({ reason: "network", detail: "ENOTFOUND" }),
			),
		).toMatchObject({ kind: "unavailable", why: { reason: "network" } });
	});

	it.each([
		["https://app.herokuapp.com/", "Heroku"],
		["https://x.hf.space/", "Hugging Face Spaces"],
		["https://huggingface.co/spaces/a/b", "Hugging Face Spaces"],
		["https://x.fly.dev/", "Fly.io"],
		["https://x.koyeb.app/", "Koyeb"],
		["https://x.replit.app/", "Replit deployments"],
	])(
		"a fast answer from %s still warns: it sleeps free sites",
		(link, name) => {
			expect(slow(1, link)).toMatchObject({
				kind: "borderline",
				summary: expect.stringContaining(`${name} puts free sites to sleep`),
			});
		},
	);

	it("a host that does not sleep sites and answers fast is met", () => {
		expect(slow(1, "https://o.github.io/r/").kind).toBe("met");
	});

	it("no web link steps aside", () => {
		expect(slow(1, "").kind).toBe("notApplicable");
	});
});

describe("linkIsDead", () => {
	const cases: [string, Partial<Facts>][] = [
		["200", answered(200)],
		["301", answered(301)],
		["304", answered(304)],
		["400", answered(400)],
		["401", answered(401)],
		["403", answered(403)],
		["404", answered(404)],
		["410", answered(410)],
		["429", answered(429)],
		["500", answered(500)],
		["503", answered(503)],
		[
			"404 behind a protection page",
			answered(404, { headers: { "cf-mitigated": "challenge" } }),
		],
		[
			"no connection",
			probeFailed({ reason: "network", detail: "ECONNREFUSED" }),
		],
		["a timeout", probeFailed({ reason: "timeout" })],
		["a private address", probeFailed({ reason: "invalid-link", detail: "x" })],
		[
			"a browser that could not connect",
			{
				...browser,
				...probeFailed({ reason: "network", detail: "Failed to fetch" }),
			},
		],
		[
			"a browser that reached the site neither way",
			{ ...browser, ...probeFailed({ reason: "browser-unreachable" }) },
		],
		[
			"a browser's opaque answer",
			{
				...browser,
				...probe({ readable: false, why: { reason: "browser-cors" } }),
			},
		],
		[
			"an http link from an https page",
			{ ...browser, ...probeFailed({ reason: "browser-mixed-content" }) },
		],
	];

	it.each(cases)(
		"says dead exactly when PLAY-REACHABLE is not met: %s",
		(_name, more) => {
			const context = playContext(url, ["web-app"], more);
			const reach = runCheck(
				playableProbeChecks,
				"PLAY-REACHABLE",
				url,
				["web-app"],
				more,
			);
			expect(linkIsDead(context)).toBe(reach.kind === "notMet");
		},
	);

	it("is dead for a 404, a server error, a redirect to nowhere and a command line that could not connect, and not for the rest", () => {
		const dead = cases
			.filter(([, more]) => linkIsDead(playContext(url, ["web-app"], more)))
			.map(([name]) => name);
		expect(dead).toEqual([
			"301",
			"304",
			"400",
			"404",
			"410",
			"500",
			"503",
			"no connection",
			"a timeout",
		]);
	});
});
