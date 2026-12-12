import { describe, expect, it } from "vitest";
import * as hostLists from "../catalogue/hosts.ts";
import { type HostEntry, videoExtensions } from "../catalogue/hosts.ts";
import { linkShapes } from "../catalogue/link-shapes.ts";
import { urlIdNames } from "../model/url.ts";
import { classifyUrl } from "./classify.ts";
import { findHostEntry } from "./host.ts";

const lists = Object.entries(hostLists).filter(
	(pair): pair is [string, readonly HostEntry[]] =>
		Array.isArray(pair[1]) &&
		pair[1].every((item) => typeof item === "object" && "host" in item),
);

describe("the host lists", () => {
	it("are found by name", () => {
		expect(lists.map(([name]) => name)).toContain("webDisallowed");
		expect(lists.length).toBeGreaterThanOrEqual(18);
	});

	describe.each(lists)("%s", (_name, list) => {
		it("is not empty", () => {
			expect(list.length).toBeGreaterThan(0);
		});

		it("has well-formed patterns, labels and origins", () => {
			for (const entry of list) {
				expect(entry.host, entry.host).toMatch(
					/^(\*\.)?[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/,
				);
				expect(entry.host.startsWith("www.")).toBe(false);
				expect(entry.label.trim()).not.toBe("");
				expect(["guidelines", "shipshape"]).toContain(entry.origin);
				if (entry.path !== undefined)
					expect(entry.path).toMatch(/^\/[a-z0-9_-]+(\/[a-z0-9_-]+)*$/i);
			}
		});

		it("finds every one of its own entries from a sample link", () => {
			for (const entry of list) {
				const host = entry.host.replace(/^\*\./, "sample.");
				expect(
					findHostEntry({ host, path: entry.path ?? "/x" }, list),
					entry.host,
				).toBeDefined();
			}
		});

		it("spells Hack Club exactly in every label", () => {
			for (const entry of list) {
				for (const match of entry.label.match(/hack\s*club/gi) ?? []) {
					expect(match).toBe("Hack Club");
				}
			}
		});
	});
});

describe("the video extensions", () => {
	it("are lower case, unique, and each has a level and an origin", () => {
		const names = videoExtensions.map((entry) => entry.extension);
		expect(new Set(names).size).toBe(names.length);
		for (const entry of videoExtensions) {
			expect(entry.extension).toMatch(/^[a-z0-9]+$/);
			expect(["preferred", "warn", "disallowed"]).toContain(entry.level);
			expect(["guidelines", "shipshape"]).toContain(entry.origin);
		}
	});

	it("follow the requirements page: mp4 and webm pass, mov and m4v warn, the rest fail", () => {
		const level = (extension: string) =>
			videoExtensions.find((entry) => entry.extension === extension)?.level;
		expect(["mp4", "webm"].map(level)).toEqual(["preferred", "preferred"]);
		expect(["mov", "m4v"].map(level)).toEqual(["warn", "warn"]);
		expect(["avi", "wmv", "mkv", "flv", "mpg", "3gp"].map(level)).toEqual(
			Array(6).fill("disallowed"),
		);
	});
});

describe("the link shapes", () => {
	it("have lower-case host patterns, at least one example and a service slug", () => {
		for (const shape of linkShapes) {
			expect(shape.service).toMatch(/^[a-z][a-z0-9-]*$/);
			expect(shape.examples.length, shape.service).toBeGreaterThan(0);
			for (const host of shape.hosts) expect(host).toBe(host.toLowerCase());
		}
	});

	it("name only ids the model knows, in their path patterns", () => {
		for (const shape of linkShapes) {
			const groups = [
				...(shape.path?.source.matchAll(/\(\?<(\w+)>/g) ?? []),
			].map((match) => match[1]);
			const names = [
				...groups,
				...Object.values(shape.query ?? {}),
				shape.subdomainId,
				...Object.keys(shape.fixed ?? {}),
			];
			for (const name of names) {
				if (name !== undefined)
					expect(urlIdNames, `${shape.service}: ${name}`).toContain(name);
			}
		}
	});

	it("require a query parameter only when they read one", () => {
		for (const shape of linkShapes) {
			for (const name of shape.requireQuery ?? []) {
				expect(Object.keys(shape.query ?? {}), shape.service).toContain(name);
			}
		}
	});

	it.each(
		linkShapes.flatMap((shape) =>
			shape.examples.map((example) => [shape, example] as const),
		),
	)("classifies the example of %o: %s", (shape, example) => {
		const found = classifyUrl(example);
		expect({ kind: found.kind, service: found.service }).toEqual({
			kind: shape.kind,
			service: shape.service,
		});
	});
});
