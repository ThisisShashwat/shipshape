import { describe, expect, it } from "vitest";
import {
	isChromeExtensionId,
	isSameRepository,
	repositoryOf,
} from "./package-links.ts";
import { parseCodeUrl } from "./url.ts";

const code = (url: string) => {
	const parsed = parseCodeUrl(url);
	if (!parsed.ok) throw new Error(`not a code url: ${url}`);
	return parsed.value;
};

describe("repositoryOf", () => {
	it.each([
		["https://github.com/o/r", "github.com", "o", "r"],
		["https://github.com/o/r.git", "github.com", "o", "r"],
		["git+https://github.com/o/r.git", "github.com", "o", "r"],
		["git+ssh://git@github.com/o/r.git", "github.com", "o", "r"],
		["git://github.com/o/r.git", "github.com", "o", "r"],
		["ssh://git@github.com/o/r", "github.com", "o", "r"],
		["git@github.com:o/r.git", "github.com", "o", "r"],
		["github:o/r", "github.com", "o", "r"],
		["gitlab:o/r", "gitlab.com", "o", "r"],
		["bitbucket:o/r", "bitbucket.org", "o", "r"],
		["o/r", "github.com", "o", "r"],
		["https://github.com/o/r#readme", "github.com", "o", "r"],
		["https://github.com/o/r/tree/main/packages/x", "github.com", "o", "r"],
		["https://github.com/o/r/issues", "github.com", "o", "r"],
		["https://o.github.io/r/", "github.com", "o", "r"],
		["https://o.github.io/r/docs/intro", "github.com", "o", "r"],
		["  https://github.com/o/r  ", "github.com", "o", "r"],
	])("%s is %s %s/%s", (text, host, owner, name) => {
		expect(repositoryOf(text)).toEqual({ host, owner, name });
	});

	it.each([
		"",
		"https://tool.example",
		"https://o.github.io/",
		"not a link",
		"https://github.com/o",
	])("%j names no repository", (text) => {
		expect(repositoryOf(text)?.host).not.toBe("github.com");
	});
});

describe("isSameRepository", () => {
	const mine = code("https://github.com/Pod4g/Hiper");

	it.each([
		"https://github.com/pod4g/hiper",
		"git+https://github.com/POD4G/hiper.git",
		"github:pod4g/hiper",
		"pod4g/hiper",
		"https://github.com/pod4g/hiper#readme",
		"https://pod4g.github.io/hiper",
	])("%s is the same repository, whatever the case", (text) => {
		expect(isSameRepository(text, mine)).toBe(true);
	});

	it.each([
		"https://github.com/pod4g/other",
		"https://github.com/someone/hiper",
		"https://gitlab.com/pod4g/hiper",
		"https://hiper.example",
		"",
	])("%s is another", (text) => {
		expect(isSameRepository(text, mine)).toBe(false);
	});
});

describe("isChromeExtensionId", () => {
	it("is 32 letters from a to p", () => {
		expect(isChromeExtensionId("ddkjiahejlhfcafbddmgiahcphecmpfh")).toBe(true);
	});

	it.each([
		undefined,
		"",
		"ddkjiahejlhfcafbddmgiahcphecmpf",
		"ddkjiahejlhfcafbddmgiahcphecmpfhh",
		"ddkjiahejlhfcafbddmgiahcphecmpfz",
		"DDKJIAHEJLHFCAFBDDMGIAHCPHECMPFH",
		"ublock-origin-lite",
	])("%j is not", (text) => {
		expect(isChromeExtensionId(text)).toBe(false);
	});
});
