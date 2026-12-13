// The list of programs for a terminal and as JSON: a pack with no status (a pack of one's own) has
// no status line and no status fields. The pack here is synthetic.
import { describe, expect, it } from "vitest";
import type { ProgramPack } from "../model/program.ts";
import { programsToJson, programsToText } from "./programs-list.ts";

const bare: ProgramPack = {
	id: "mini",
	name: "Mini",
	page: "https://example.org/mini",
	readOn: "2026-12-13",
	rules: [
		{
			id: "PROG-MINI-1",
			title: "A .gitignore file",
			level: "recommended",
			appliesTo: "software",
			predicate: { kind: "filesPresent", globs: [".gitignore"] },
			fix: "Add a .gitignore file that leaves out node_modules and .env.",
			says: "A .gitignore that excludes node_modules.",
		},
	],
};

describe("a pack with no status", () => {
	it("has no status line in the text", () => {
		expect(programsToText([bare])).not.toContain("status");
	});

	it("has no status fields in the JSON", () => {
		const [listed] = JSON.parse(programsToJson([bare])).programs;
		expect(listed).not.toHaveProperty("status");
		expect(listed).not.toHaveProperty("statusObserved");
	});
});

describe("a pack with a status", () => {
	const ended: ProgramPack = {
		...bare,
		status: "ended",
		statusObserved: "2026-12-13",
	};

	it("says it under where its rules come from", () => {
		const lines = programsToText([ended]).split("\n");
		const from = lines.findIndex((line) => line.startsWith("  from "));
		expect(lines[from + 1]).toBe("  status: ended, as of 2026-12-13");
	});

	it("gives it in the JSON, with its day", () => {
		const [listed] = JSON.parse(programsToJson([ended])).programs;
		expect(listed).toMatchObject({
			status: "ended",
			statusObserved: "2026-12-13",
		});
	});
});
