/**
 * How a bot-protection service shows that it answered instead of the site. A reviewer's browser
 * usually passes such a check and shipshape cannot, so these answers are "needs a person", never a
 * failure of the project. Section 6 of docs/ship-requirements.md, PLAY-REACHABLE.
 */

export type ProtectionOrigin =
	/** The service documents the sign. */
	| "documented"
	/** Seen on real answers (a recorded fixture, or reports by users), not documented by the service. */
	| "observed";

/** A response header whose value says a challenge was served. */
export type ProtectionHeader = {
	header: string;
	/** Lower-case values that count. */
	values: readonly string[];
	service: string;
	origin: ProtectionOrigin;
};

export const protectionHeaders: readonly ProtectionHeader[] = [
	// https://developers.cloudflare.com/cloudflare-challenges/challenge-types/challenge-pages/detect-response/
	{
		header: "cf-mitigated",
		values: ["challenge"],
		service: "Cloudflare",
		origin: "documented",
	},
	// https://docs.aws.amazon.com/waf/latest/developerguide/waf-captcha-and-challenge-actions.html
	{
		header: "x-amzn-waf-action",
		values: ["challenge", "captcha"],
		service: "AWS WAF",
		origin: "documented",
	},
	// Reported by Vercel's own customers on its "Security Checkpoint"; Vercel documents the action, not the header.
	{
		header: "x-vercel-mitigated",
		values: ["challenge"],
		service: "Vercel",
		origin: "observed",
	},
];

/** The title of a challenge page. Matched against the whole title, ignoring case. */
export type ProtectionTitle = {
	title: RegExp;
	service: string;
	origin: ProtectionOrigin;
};

export const protectionTitles: readonly ProtectionTitle[] = [
	// The interstitial npmjs.com answered with in 2026-12 (fixtures/pages).
	{ title: /^just a moment\.{3}$/i, service: "Cloudflare", origin: "observed" },
	{
		title: /^attention required! \| cloudflare$/i,
		service: "Cloudflare",
		origin: "observed",
	},
	{
		title: /^vercel security checkpoint$/i,
		service: "Vercel",
		origin: "observed",
	},
	{
		title: /^making sure you(?:'|’)re not a bot!?$/i,
		service: "Anubis",
		origin: "observed",
	},
];
