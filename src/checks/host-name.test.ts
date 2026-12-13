// Synthetic: the Code URLs and facts are made by hand.
import { describe, expect, it } from "vitest";
import { parseCodeUrl } from "../analyse/url.ts";
import { readableNames } from "../catalogue/provider-names.ts";
import { codeChecks } from "./code.ts";
import { hostName, hostNamesLicense } from "./host-name.ts";
import { contextOf, failed } from "./test-facts.ts";

const on = (url: string) => ({ code: parseCodeUrl(url) });

describe("hostName", () => {
	it.each([
		["https://github.com/o/r", "GitHub"],
		["https://gitlab.com/group/sub/r", "GitLab"],
		["https://codeberg.org/o/r", "Codeberg"],
	])("%s is on %s", (url, name) => {
		expect(hostName(on(url))).toBe(name);
	});

	it("is GitHub for a link that is not a repository, whose host nothing is said about", () => {
		expect(hostName(on("https://github.com/o"))).toBe("GitHub");
		expect(hostName(on("not a link"))).toBe("GitHub");
	});

	it.each([
		["https://github.com/o/r", true],
		["https://gitlab.com/o/r", true],
		["https://codeberg.org/o/r", false],
	])("%s: its answer names a license: %s", (url, names) => {
		expect(hostNamesLicense(on(url))).toBe(names);
	});

	it("lists the hosts shipshape reads", () => {
		expect(readableNames).toBe("GitHub, GitLab and Codeberg");
	});
});

describe("a message about what the host shows names the host", () => {
	const publicRule = (url: string) => {
		const check = codeChecks["CODE-PUBLIC"];
		if (!check) throw new Error("no check CODE-PUBLIC");
		return check(
			contextOf({ ...on(url), repo: failed({ reason: "not-found" }) }),
		);
	};

	it("a repository GitHub does not show", () => {
		expect(publicRule("https://github.com/o/r")).toMatchObject({
			kind: "notMet",
			summary: expect.stringMatching(/^GitHub shows nothing at this address/),
		});
	});

	it("a project GitLab does not show", () => {
		expect(publicRule("https://gitlab.com/o/r")).toMatchObject({
			kind: "notMet",
			summary: expect.stringMatching(/^GitLab shows nothing at this address/),
		});
	});
});
