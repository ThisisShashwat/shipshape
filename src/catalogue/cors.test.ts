import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { corsObservations } from "./cors.ts";

const architecture = readFileSync("docs/architecture.md", "utf8");

describe("the CORS observations", () => {
	it("each is dated, and no date is in the future", () => {
		for (const entry of corsObservations) {
			expect(entry.observed).toMatch(/^\d{4}-\d{2}-\d{2}$/);
			expect(new Date(entry.observed).getTime()).toBeLessThanOrEqual(
				Date.now(),
			);
		}
	});

	it("each address is a web address once its names are filled in, on the host it says", () => {
		for (const entry of corsObservations) {
			const filled = new URL(
				entry.address.replace(/<[^>]+>/g, "name").replace(/ /g, "-"),
			);
			const host = filled.hostname;
			expect(
				entry.host.startsWith("*.")
					? host.endsWith(entry.host.slice(1))
					: host === entry.host,
				entry.service,
			).toBe(true);
		}
	});

	it("each address is measured once", () => {
		const keys = corsObservations.map((entry) => entry.address);
		expect(new Set(keys).size).toBe(keys.length);
	});

	it("the architecture document has a row for each, with the same readability and day", () => {
		const rows = architecture
			.split("\n")
			.filter((line) => line.startsWith("| "))
			.map((line) => line.split("|").map((cell) => cell.trim()));
		for (const entry of corsObservations) {
			const row = rows.find((cells) => cells[1] === entry.service);
			expect(row, entry.service).toBeDefined();
			expect(row?.[2], entry.service).toBe(`\`${entry.address}\``);
			expect(row?.[3], entry.service).toBe(
				entry.readable ? "readable" : "not readable",
			);
			expect(row?.[4], entry.service).toBe(entry.observed);
		}
	});

	it("the architecture document has no row of a service that is not measured", () => {
		const names = new Set(corsObservations.map((entry) => entry.service));
		const measured = architecture
			.split("\n")
			.filter((line) =>
				/\| (?:not )?readable \| \d{4}-\d{2}-\d{2} \|/.test(line),
			)
			.map((line) => line.split("|")[1]?.trim());
		expect(measured.length).toBe(names.size);
		for (const name of measured) expect(names.has(name ?? ""), name).toBe(true);
	});
});
