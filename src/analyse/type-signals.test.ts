import { describe, expect, it } from "vitest";
import { linkShapes } from "../catalogue/link-shapes.ts";
import {
	absorbs,
	highScore,
	minimumScore,
	secondaryShare,
	typeSignals,
} from "../catalogue/type-signals.ts";
import { projectTypes } from "../model/project-type.ts";

/** The text of a pattern without its escapes (`\b`, `\.`), so upper-case letters left are real ones. */
function literalLetters(pattern: RegExp): string {
	return pattern.source.replace(/\\./g, "");
}

describe("type signals (data self-tests)", () => {
	it("has at least one signal in favour of each project type", () => {
		for (const type of projectTypes) {
			const favour = typeSignals.filter(
				(signal) => signal.type === type && signal.points > 0,
			);
			expect(favour.length, type).toBeGreaterThan(0);
		}
	});

	it("gives every signal whole, non-zero points and a reason", () => {
		for (const signal of typeSignals) {
			expect(Number.isInteger(signal.points), signal.why).toBe(true);
			expect(signal.points, signal.why).not.toBe(0);
			expect(signal.why.length, signal.why).toBeGreaterThan(10);
		}
	});

	it("never says the same thing twice for one type", () => {
		const seen = new Set<string>();
		for (const { type, why } of typeSignals) {
			const key = `${type}: ${why}`;
			expect(seen.has(key), key).toBe(false);
			seen.add(key);
		}
	});

	it("writes path and file patterns in lower case, as they are matched against lower-case paths", () => {
		for (const { test, why } of typeSignals) {
			if ("path" in test) {
				expect(literalLetters(test.path), why).not.toMatch(/[A-Z]/);
			}
			if ("manifestText" in test) {
				expect(literalLetters(test.manifestText.file), why).not.toMatch(
					/[A-Z]/,
				);
			}
		}
	});

	it("names only services, hosts, topics and dependencies in lower case", () => {
		for (const { test, why } of typeSignals) {
			if ("service" in test) {
				for (const name of test.service)
					expect(name, why).toBe(name.toLowerCase());
			}
			if ("host" in test) expect(test.host, why).toBe(test.host.toLowerCase());
			if ("topic" in test) {
				for (const name of test.topic)
					expect(name, why).toBe(name.toLowerCase());
			}
			if ("dependency" in test) {
				for (const name of test.dependency) {
					expect(name, why).toBe(name.toLowerCase());
				}
			}
		}
	});

	it("uses only service names the link shapes can produce", () => {
		const known = new Set(linkShapes.map((shape) => shape.service));
		for (const { test, why } of typeSignals) {
			if ("service" in test) {
				for (const name of test.service)
					expect(known.has(name), `${why}: ${name}`).toBe(true);
			}
		}
	});

	it("keeps its thresholds in order", () => {
		expect(minimumScore).toBeLessThan(highScore);
		expect(secondaryShare).toBeGreaterThan(0);
		expect(secondaryShare).toBeLessThan(1);
		for (const [type, others] of Object.entries(absorbs)) {
			expect(projectTypes).toContain(type);
			for (const other of others ?? []) {
				expect(projectTypes).toContain(other);
				expect(other).not.toBe(type);
			}
		}
	});
});
