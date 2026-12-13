import type { Why } from "../model/fact.ts";
import { readableNames } from "./provider-names.ts";

/** An ISO time as `2026-12-12 13:00 UTC`: the same in every time zone, so a report reads the same everywhere. */
export function utcTime(iso: string): string {
	const time = new Date(iso);
	if (Number.isNaN(time.getTime())) return iso;
	return `${time.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

/** Why a fact could not be read, in a short phrase that fits after "could not be read:". */
export function whyText(why: Why): string {
	switch (why.reason) {
		case "browser-cors":
			return "this browser is not allowed to read that page (the command line tool can)";
		case "browser-mixed-content":
			return "this browser cannot open an http link from an https page";
		case "browser-unreachable":
			return "this browser could not reach the site, which may be down or may refuse a browser's request and still work for everyone else (the command line tool can tell)";
		case "network":
			return `the request failed (${why.detail})`;
		case "timeout":
			return "the request took too long";
		case "rate-limited": {
			const service = why.service ?? "GitHub";
			return why.resetAt
				? `${service}'s request limit is used up until ${utcTime(why.resetAt)}`
				: `${service}'s request limit is used up`;
		}
		case "not-found":
			return "it was not found";
		case "forbidden":
			return "access was refused";
		case "too-large":
			return "it is too large to read";
		case "bot-protection":
			return `a bot-protection page answered (${why.detail}), which a person's browser may pass and shipshape cannot`;
		case "unsupported-host":
			return `shipshape reads repositories on ${readableNames} only for now (this one is on ${why.host})`;
		case "invalid-link":
			return why.detail;
		case "unreadable-format":
			return `shipshape cannot read it (${why.detail})`;
	}
}
