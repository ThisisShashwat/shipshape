import { describe, expect, it } from "vitest";
import type { Why } from "../model/fact.ts";
import { utcTime, whyText } from "./why-text.ts";

describe("whyText", () => {
	it.each<[Why, string]>([
		[
			{ reason: "browser-cors" },
			"this browser is not allowed to read that page (the command line tool can)",
		],
		[
			{ reason: "browser-mixed-content" },
			"this browser cannot open an http link from an https page",
		],
		[
			{ reason: "browser-unreachable" },
			"this browser could not reach the site, which may be down or may refuse a browser's request and still work for everyone else (the command line tool can tell)",
		],
		[
			{ reason: "network", detail: "ENOTFOUND" },
			"the request failed (ENOTFOUND)",
		],
		[{ reason: "timeout" }, "the request took too long"],
		[{ reason: "rate-limited" }, "GitHub's request limit is used up"],
		[
			{ reason: "rate-limited", resetAt: "2026-12-12T13:00:00.000Z" },
			"GitHub's request limit is used up until 2026-12-12 13:00 UTC",
		],
		[
			{
				reason: "rate-limited",
				resetAt: "2026-12-12T13:00:00.000Z",
				service: "crates.io",
			},
			"crates.io's request limit is used up until 2026-12-12 13:00 UTC",
		],
		[{ reason: "not-found" }, "it was not found"],
		[{ reason: "forbidden" }, "access was refused"],
		[{ reason: "too-large" }, "it is too large to read"],
		[
			{
				reason: "bot-protection",
				detail: "Cloudflare (cf-mitigated: challenge)",
			},
			"a bot-protection page answered (Cloudflare (cf-mitigated: challenge)), which a person's browser may pass and shipshape cannot",
		],
		[
			{ reason: "unsupported-host", host: "bitbucket.org" },
			"shipshape reads repositories on GitHub, GitLab and Codeberg only for now (this one is on bitbucket.org)",
		],
		[
			{
				reason: "invalid-link",
				detail: "the Code URL is not a repository link",
			},
			"the Code URL is not a repository link",
		],
		[
			{ reason: "unreadable-format", detail: "a spreadsheet, .xlsx" },
			"shipshape cannot read it (a spreadsheet, .xlsx)",
		],
	])("%j reads %s", (why, text) => {
		expect(whyText(why)).toBe(text);
	});

	it("never uses an em dash or an en dash", () => {
		const reasons: Why[] = [
			{ reason: "browser-cors" },
			{ reason: "browser-unreachable" },
			{ reason: "timeout" },
			{ reason: "rate-limited", resetAt: "2026-12-12T13:00:00Z" },
		];
		for (const why of reasons) expect(whyText(why)).not.toMatch(/[—–]/);
	});
});

describe("utcTime", () => {
	it("writes a time in UTC to the minute", () => {
		expect(utcTime("2026-12-12T13:05:59Z")).toBe("2026-12-12 13:05 UTC");
		expect(utcTime("2026-12-12T18:35:00+05:30")).toBe("2026-12-12 13:05 UTC");
	});

	it("gives back text that is not a time", () => {
		expect(utcTime("soon")).toBe("soon");
	});
});
