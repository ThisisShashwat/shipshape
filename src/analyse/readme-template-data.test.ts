// The app holds the starter READMEs as fingerprints (catalogue/template-fingerprints.ts), made from
// the texts of catalogue/templates.ts by scripts/make-template-fingerprints.ts. These tests keep
// the two in step and keep the texts, which weigh four times as much, out of the app.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { starterFingerprints } from "../catalogue/template-fingerprints.ts";
import { starterTemplates } from "../catalogue/templates.ts";
import {
	fingerprint,
	fingerprintsOfStarter,
	keysOfStarter,
} from "./readme-template.ts";

const src = fileURLToPath(new URL("../", import.meta.url));

describe("the starter fingerprints", () => {
	it("are those of the starter texts: run scripts/make-template-fingerprints.ts when this fails", () => {
		const expected = starterTemplates.map((template) => ({
			id: template.id,
			name: template.name,
			versions: template.versions.map((version) =>
				fingerprintsOfStarter(version.lines.join("\n")),
			),
		}));
		expect(starterFingerprints).toEqual(expected);
	});

	it("are six characters for each line, from the 64 URL-safe digits", () => {
		for (const template of starterFingerprints) {
			for (const version of template.versions) {
				expect(version.length % 6, template.id).toBe(0);
				expect(version).toMatch(/^[A-Za-z0-9_-]+$/);
			}
		}
	});

	it("give no two different lines the same fingerprint, among the lines of every starter", () => {
		const keys = new Set(
			starterTemplates.flatMap((template) =>
				template.versions.flatMap((version) =>
					keysOfStarter(version.lines.join("\n")),
				),
			),
		);
		expect(keys.size).toBeGreaterThan(300);
		expect(new Set([...keys].map(fingerprint)).size).toBe(keys.size);
	});

	it("do not change with the case, punctuation or numbers of a line, as the lines are compared", () => {
		expect(fingerprint("getting started with create react app")).toBe(
			fingerprint("getting started with create react app"),
		);
		expect(
			fingerprintsOfStarter("# Getting Started with Create React App 5!"),
		).toBe(fingerprintsOfStarter("# getting started with create react app"));
	});
});

describe("the starter texts", () => {
	it("are not imported by any file the app is built from", () => {
		const importers = (
			readdirSync(src, { recursive: true, encoding: "utf8" }) as string[]
		)
			.filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
			.filter((file) =>
				/catalogue\/templates(\.ts)?"/.test(
					readFileSync(join(src, file), "utf8"),
				),
			)
			.map((file) => file.replaceAll("\\", "/"));
		expect(importers).toEqual([]);
	});
});
