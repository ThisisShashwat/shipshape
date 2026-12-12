import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { projectTypes } from "../model/project-type.ts";
import type { AppliesTo } from "../model/rule.ts";
import { ruleById, rules } from "./index.ts";

// Keeps docs/ship-requirements.md and the catalogue data in step: the page is the specification, the
// data is what the checks use, and either one changing alone makes this fail.

const markdown = readFileSync(
	new URL("../../docs/ship-requirements.md", import.meta.url),
	"utf8",
);

type Table = { header: string[]; rows: string[][] };

const ruleId = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+$/;
const idInText = /`([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+)`/g;

function cells(line: string): string[] {
	return line
		.trim()
		.replace(/^\||\|$/g, "")
		.split(/(?<!\\)\|/)
		.map((cell) => cell.trim());
}

function tablesOf(section: string): Table[] {
	const tables: Table[] = [];
	let block: string[] = [];
	const flush = () => {
		if (block.length >= 2) {
			tables.push({
				header: cells(block[0] ?? ""),
				rows: block.slice(2).map(cells),
			});
		}
		block = [];
	};
	for (const line of section.split("\n")) {
		if (line.startsWith("|")) block.push(line);
		else flush();
	}
	flush();
	return tables;
}

/** The text of one numbered section ("## 3. README") up to the next one. */
function section(number: number): string {
	const start = markdown.indexOf(`\n## ${number}. `);
	const end = markdown.indexOf(`\n## ${number + 1}. `, start + 1);
	if (start < 0)
		throw new Error(`no section ${number} in the requirements page`);
	return markdown.slice(start, end < 0 ? undefined : end);
}

function unquote(cell: string): string {
	return cell.replace(/^`|`$/g, "");
}

type DocRule = {
	id: string;
	types?: string[];
	level?: string;
	mode?: string;
};

function expandTypes(cell: string): string[] {
	const named = [...cell.matchAll(/`([a-z-]+)`/g)]
		.map((match) => match[1] ?? "")
		.filter((name) => (projectTypes as readonly string[]).includes(name));
	if (/^all except/.test(cell)) {
		return projectTypes.filter((type) => !named.includes(type));
	}
	if (/^all\b/.test(cell)) return [...projectTypes];
	if (/^software\b/.test(cell)) {
		return projectTypes.filter((type) => type !== "hardware");
	}
	return named;
}

/** The rules of the rule tables of sections 1 to 15, with what each table says about them. */
function rulesInTheDocs(): DocRule[] {
	const found: DocRule[] = [];
	for (let number = 1; number <= 15; number++) {
		for (const table of tablesOf(section(number))) {
			const column = (name: string) => table.header.indexOf(name);
			for (const row of table.rows) {
				const id = unquote(row[0] ?? "");
				if (!ruleId.test(id)) continue;
				const rule: DocRule = { id };
				const types = row[column("Types")];
				if (types !== undefined) rule.types = expandTypes(types);
				const level = row[column("Level")];
				if (level !== undefined) rule.level = level.split(/\s/)[0];
				const mode = row[column("Mode")];
				if (mode !== undefined) {
					rule.mode = mode.includes("assisted") ? "assisted" : "automated";
				}
				found.push(rule);
			}
		}
	}
	return found;
}

function typesOf(appliesTo: AppliesTo): string[] {
	if (appliesTo === "all") return [...projectTypes];
	if (appliesTo === "software") {
		return projectTypes.filter((type) => type !== "hardware");
	}
	return [...appliesTo];
}

describe("docs/ship-requirements.md and the catalogue", () => {
	const docRules = rulesInTheDocs();

	it("has every rule of the rule tables in the catalogue, and the reverse", () => {
		const ids = docRules.map((rule) => rule.id);
		expect(new Set(ids).size, "an id appears in two tables").toBe(ids.length);
		expect([...ids].sort()).toEqual(rules.map((rule) => rule.id).sort());
	});

	it("lists the rules in the order of the catalogue", () => {
		expect(docRules.map((rule) => rule.id)).toEqual(
			rules.map((rule) => rule.id),
		);
	});

	it("agrees on the project types each rule applies to", () => {
		for (const doc of docRules) {
			if (!doc.types) continue;
			const rule = ruleById.get(doc.id);
			expect(typesOf(rule?.appliesTo ?? []).sort(), doc.id).toEqual(
				[...doc.types].sort(),
			);
		}
	});

	it("agrees on required or recommended", () => {
		for (const doc of docRules) {
			if (doc.level)
				expect(ruleById.get(doc.id)?.level, doc.id).toBe(doc.level);
		}
	});

	it("agrees on automated or assisted", () => {
		for (const doc of docRules) {
			if (doc.mode) expect(ruleById.get(doc.id)?.mode, doc.id).toBe(doc.mode);
		}
	});

	describe("the assisted questions table", () => {
		const table = tablesOf(section(16)).find(
			(candidate) => candidate.header[0] === "Rule",
		);
		const questions = (table?.rows ?? []).map((row) => ({
			id: unquote(row[0] ?? ""),
			text: row[1] ?? "",
			evidence: row[2] ?? "",
		}));

		it("lists exactly the assisted rules", () => {
			const assisted = rules
				.filter((rule) => rule.mode === "assisted")
				.map((rule) => rule.id);
			expect(questions.map((question) => question.id).sort()).toEqual(
				assisted.sort(),
			);
		});

		it("gives each rule the question and the evidence labels of the table", () => {
			const differences = questions.flatMap((doc) => {
				const question = ruleById.get(doc.id)?.question;
				const evidence = question?.evidence.join(", ") ?? "";
				return [
					question?.text === doc.text
						? []
						: [`${doc.id} question: "${question?.text}" is not "${doc.text}"`],
					evidence.toLowerCase() === doc.evidence.toLowerCase()
						? []
						: [`${doc.id} evidence: "${evidence}" is not "${doc.evidence}"`],
				].flat();
			});
			expect(differences).toEqual([]);
		});
	});

	describe("the coverage table", () => {
		const coverage = section(17);
		const mentioned = new Set(
			[...coverage.matchAll(idInText)].map((match) => match[1] ?? ""),
		);

		it("names only rules that exist", () => {
			for (const id of mentioned) expect(ruleById.has(id), id).toBe(true);
		});

		it("covers every rule", () => {
			for (const rule of rules)
				expect(mentioned.has(rule.id), rule.id).toBe(true);
		});
	});
});
