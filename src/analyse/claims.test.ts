import { describe, expect, it } from "vitest";
import {
	extractClaims,
	formSet,
	locateClaims,
	type ProjectWords,
	wordsOf,
} from "./claims.ts";

describe("wordsOf", () => {
	it("lower-cases and drops punctuation", () => {
		expect(wordsOf("Google log-in, v2!")).toEqual([
			"google",
			"log",
			"in",
			"v2",
		]);
	});
});

describe("extractClaims", () => {
	it("cuts at commas, 'and', 'with' and '&', and keeps the words that say something", () => {
		const claims = extractClaims(
			"A web app that lets you track habits, see weekly charts and share them with friends",
		);
		expect(claims).toEqual([
			{
				text: "A web app that lets you track habits",
				words: ["track", "habits"],
			},
			{ text: "see weekly charts", words: ["see", "weekly", "charts"] },
			{ text: "share them", words: ["share"] },
			{ text: "friends", words: ["friends"] },
		]);
	});

	it("drops a part with nothing but little words, and says nothing for a description of them", () => {
		expect(extractClaims("A simple web app.")).toEqual([]);
		expect(extractClaims("")).toEqual([]);
	});

	it("cuts at full stops and new lines", () => {
		const claims = extractClaims("Plays music.\nStreams radio");
		expect(claims.map((claim) => claim.text)).toEqual([
			"Plays music",
			"Streams radio",
		]);
	});

	it("does not cut inside a word that contains 'and'", () => {
		const claims = extractClaims("Sandbox for candy shops");
		expect(claims).toHaveLength(1);
		expect(claims[0]?.words).toEqual(["sandbox", "candy", "shops"]);
	});

	it("repeats no word within a claim", () => {
		expect(extractClaims("chess chess chess")[0]?.words).toEqual(["chess"]);
	});

	it("keeps at most twelve claims", () => {
		const many = Array.from({ length: 20 }, (_, i) => `feature${i}`).join(", ");
		expect(extractClaims(many)).toHaveLength(12);
	});
});

describe("formSet", () => {
	it("matches a word by its forms", () => {
		const set = formSet(["tracks", "readme", "games"]);
		expect(set.has("track")).toBe(true);
		expect(set.has("game")).toBe(true);
		expect(set.has("read")).toBe(false);
	});
});

describe("locateClaims", () => {
	const project = (
		parts: Partial<Record<keyof ProjectWords, string[]>>,
	): ProjectWords => ({
		README: formSet(parts.README ?? []),
		packages: formSet(parts.packages ?? []),
		"file names": formSet(parts["file names"] ?? []),
	});

	it("says where each word of each claim appears, with forms matched", () => {
		const claims = extractClaims("tracks habits, Google login");
		const result = locateClaims(
			claims,
			project({ README: ["tracking", "login"], packages: ["habit"] }),
		);
		expect(result).toEqual([
			{
				text: "tracks habits",
				words: ["tracks", "habits"],
				found: { tracks: ["README"], habits: ["packages"] },
			},
			{
				text: "Google login",
				words: ["google", "login"],
				found: { google: [], login: ["README"] },
			},
		]);
	});

	it("lists every place a word is found, in order", () => {
		const result = locateClaims(
			extractClaims("chess"),
			project({
				README: ["chess"],
				packages: ["chess"],
				"file names": ["chess"],
			}),
		);
		expect(result[0]?.found).toEqual({
			chess: ["README", "packages", "file names"],
		});
	});

	it("'reading' is not found in 'readme', but is in 'read'", () => {
		const claims = extractClaims("reading list");
		expect(
			locateClaims(claims, project({ README: ["readme"] }))[0]?.found.reading,
		).toEqual([]);
		expect(
			locateClaims(claims, project({ README: ["read"] }))[0]?.found.reading,
		).toEqual(["README"]);
	});
});
