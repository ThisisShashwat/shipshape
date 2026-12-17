// A program's pack in the report and the verdict, on the recording of this project's own repository
// (the same setup as self-check.test.ts: its verdict without a program is `ready`).
import { beforeAll, describe, expect, it } from "vitest";
import { summariseReadme } from "../analyse/readme.ts";
import { rules } from "../catalogue/index.ts";
import { programById } from "../catalogue/programs/index.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import type { Facts } from "../model/facts.ts";
import type { ProgramPack } from "../model/program.ts";
import type { Submission } from "../model/submission.ts";
import { gather } from "./gather.ts";
import { buildReport } from "./report.ts";
import type { Answers } from "./run.ts";

const submission: Submission = {
	codeUrl: "https://github.com/ThisisShashwat/shipshape",
	playableUrl: "https://thisisshashwat.github.io/shipshape/",
	screenshotUrl:
		"https://raw.githubusercontent.com/ThisisShashwat/shipshape/main/docs/screenshot.png",
	description:
		"Checks whether a project is ready to ship to a Hack Club YSWS program, and says exactly what to fix.",
};

const answers: Answers = Object.fromEntries(
	rules
		.filter((rule) => rule.mode === "assisted")
		.map((rule) => [rule.id, "yes"]),
);

const options = {
	toolVersion: "0.0.0-test",
	now: () => new Date("2026-12-12T12:00:00Z"),
};

function pack(id: string): ProgramPack {
	const found = programById.get(id);
	if (!found) throw new Error(`no pack ${id}`);
	return found;
}

describe("a program in the report and the verdict", () => {
	let facts: Facts;

	beforeAll(async () => {
		const transport = await loadFixtures([
			fixtureFolder("ThisisShashwat__shipshape"),
			pagesFolder,
			imagesFolder,
			registriesFolder,
		]);
		facts = await gather(submission, transport, options);
	});

	it("leaves the report as it was when no program is chosen", () => {
		const report = buildReport(facts, answers, options);
		expect(report.program).toBeUndefined();
		expect(report.verdict).toBe("ready");
	});

	it("groups the pack's results under the program's name, apart from the universal results", () => {
		const report = buildReport(facts, answers, {
			...options,
			program: pack("polygon"),
		});
		expect(report.program?.name).toBe("Polygon");
		expect(report.program?.results.map((r) => r.ruleId)).toEqual([
			"PROG-POLYGON-1",
			"PROG-POLYGON-2",
		]);
		expect(report.results.some((r) => r.ruleId.startsWith("PROG-"))).toBe(
			false,
		);
		expect(report.program?.counts.warn).toBe(1);
	});

	it("keeps the verdict when only a recommended rule of the pack is not met", () => {
		const report = buildReport(facts, answers, {
			...options,
			program: pack("polygon"),
		});
		expect(report.program?.results[0]?.status).toBe("warn");
		expect(report.verdict).toBe("ready");
	});

	it("makes the verdict needs-changes when a required rule of the pack fails, and never not-eligible", () => {
		const report = buildReport(facts, answers, {
			...options,
			program: pack("spud"),
		});
		const failed = report.program?.results.filter((r) => r.status === "fail");
		expect(failed?.map((r) => r.ruleId)).toContain("PROG-SPUD-1");
		expect(report.verdict).toBe("needs-changes");
	});

	it("leaves the verdict open when a required rule of the pack could not be read", () => {
		const unreadable: Facts = {
			...facts,
			languages: {
				ok: false,
				why: { reason: "timeout" },
				source: { label: "Languages", url: "https://x", readAt: "x" },
			},
		};
		const report = buildReport(unreadable, answers, {
			...options,
			program: pack("spud"),
		});
		const first = report.program?.results[0];
		expect(first?.status).toBe("review");
		expect(report.notChecked.map((n) => n.ruleId)).toContain("PROG-SPUD-1");
		// the other required rules of the pack still fail, and a failure outranks an open question
		expect(report.verdict).toBe("needs-changes");
	});

	it("is open, not ready, when the only thing missing is a required pack rule that could not be read", () => {
		const unreadable: Facts = {
			...facts,
			languages: {
				ok: false,
				why: { reason: "timeout" },
				source: { label: "Languages", url: "https://x", readAt: "x" },
			},
		};
		const onlyLanguages: ProgramPack = {
			...pack("spud"),
			rules: pack("spud").rules.slice(0, 1),
		};
		const report = buildReport(unreadable, answers, {
			...options,
			program: onlyLanguages,
		});
		expect(report.verdict).toBe("undecided");
		expect(report.open).toContainEqual({
			kind: "unavailable",
			ruleIds: expect.arrayContaining(["PROG-SPUD-1"]),
		});
	});

	/** A pack of one required rule that asks for a file this repository does not have, with a candidate. */
	function askingFor(candidateGlob: string): ProgramPack {
		return {
			id: "ask",
			name: "Ask",
			page: "https://example.com/rules",
			readOn: "2026-12-14",
			rules: [
				{
					id: "PROG-ASK-1",
					title: "A parts list",
					level: "required",
					appliesTo: "all",
					predicate: { kind: "filesPresent", globs: ["parts-list.csv"] },
					candidate: {
						predicate: { kind: "filesPresent", globs: [candidateGlob] },
						asks: "Is that the parts list?",
					},
					fix: "Save the parts list as parts-list.csv in the repository.",
					says: "A parts list as a .csv file",
				},
			],
		};
	}

	it("leaves the verdict open, not failed, when a required pack rule's name is not found but a candidate is", () => {
		const report = buildReport(facts, answers, {
			...options,
			program: askingFor("*.md"),
		});
		const asked = report.program?.results[0];
		expect(asked?.status).toBe("review");
		expect(asked?.review?.kind).toBe("question");
		expect(asked?.fix).toContain("parts-list.csv");
		expect(report.verdict).toBe("undecided");
		expect(report.open).toContainEqual({
			kind: "question",
			ruleIds: ["PROG-ASK-1"],
		});
		// it waits for a person, which is not the same as a rule that could not be read
		expect(report.notChecked).toEqual([]);
	});

	it("carries the candidate's question beside what was found, not inside it", () => {
		const asked = buildReport(facts, answers, {
			...options,
			program: askingFor("*.md"),
		}).program?.results[0];
		expect(asked?.asks).toBe("Is that the parts list?");
		expect(asked?.summary).toContain("parts-list.csv");
		expect(asked?.summary).not.toContain("Is that the parts list?");
	});

	describe("a person's answer to the question a candidate raised", () => {
		const answered = (answer: "yes" | "no" | "unsure" | "na") =>
			buildReport(
				facts,
				{ ...answers, "PROG-ASK-1": answer },
				{ ...options, program: askingFor("*.md") },
			);

		it("yes meets the rule, and a project with nothing else open is ready", () => {
			const report = answered("yes");
			const result = report.program?.results[0];
			expect(result?.status).toBe("pass");
			expect(result?.answer).toBe("yes");
			expect(result?.asks).toBe("Is that the parts list?");
			expect(result?.fix).toBeUndefined();
			expect(report.verdict).toBe("ready");
			expect(report.open).toEqual([]);
		});

		it("no fails a required rule, with the page's advice, and the verdict is needs-changes", () => {
			const report = answered("no");
			const result = report.program?.results[0];
			expect(result?.status).toBe("fail");
			expect(result?.fix).toContain("parts-list.csv");
			expect(report.verdict).toBe("needs-changes");
		});

		it("no only warns for a recommended rule, so the verdict stays ready", () => {
			const pack = askingFor("*.md");
			const recommended: ProgramPack = {
				...pack,
				rules: pack.rules.map((rule) => ({
					...rule,
					level: "recommended" as const,
				})),
			};
			const report = buildReport(
				facts,
				{ ...answers, "PROG-ASK-1": "no" },
				{ ...options, program: recommended },
			);
			expect(report.program?.results[0]?.status).toBe("warn");
			expect(report.verdict).toBe("ready");
		});

		it("not sure leaves it open, with the advice kept", () => {
			const report = answered("unsure");
			const result = report.program?.results[0];
			expect(result?.status).toBe("review");
			expect(result?.answer).toBe("unsure");
			expect(result?.fix).toContain("parts-list.csv");
			expect(report.verdict).toBe("undecided");
		});

		it("does not apply takes the rule out", () => {
			const report = answered("na");
			expect(report.program?.results[0]?.status).toBe("na");
			expect(report.verdict).toBe("ready");
		});

		it("is ignored by a rule that no candidate raised a question for", () => {
			const report = buildReport(
				facts,
				{ ...answers, "PROG-ASK-1": "yes" },
				{ ...options, program: askingFor("*.nothing-like-this") },
			);
			const result = report.program?.results[0];
			expect(result?.status).toBe("fail");
			expect(result?.answer).toBeUndefined();
			expect(result?.asks).toBeUndefined();
			expect(report.verdict).toBe("needs-changes");
		});

		it("is ignored by a rule that has no candidate at all", () => {
			const report = buildReport(
				facts,
				{ ...answers, "PROG-SPUD-1": "yes" },
				{ ...options, program: pack("spud") },
			);
			expect(
				report.program?.results.find((r) => r.ruleId === "PROG-SPUD-1")?.answer,
			).toBeUndefined();
		});
	});

	it("fails the same rule when nothing could be the thing, and the verdict is needs-changes", () => {
		const report = buildReport(facts, answers, {
			...options,
			program: askingFor("*.nothing-like-this"),
		});
		expect(report.program?.results[0]?.status).toBe("fail");
		expect(report.verdict).toBe("needs-changes");
	});

	describe("a rule that looks for English words, on a README in another language", () => {
		const wiring: ProgramPack = {
			id: "words",
			name: "Words",
			page: "https://example.com/words",
			readOn: "2026-12-14",
			rules: [
				{
					id: "PROG-WORDS-1",
					title: "A section on wiring in the README",
					level: "required",
					appliesTo: "all",
					predicate: { kind: "readmeSection", words: ["wiring"] },
					fix: "Add a section headed Wiring to the README.",
					says: "A section on wiring",
				},
			],
		};
		const polish = () => {
			if (!facts.readme?.ok) throw new Error("no readme");
			const text = `# Projekt\n\n${"To narzędzie pomaga w organizowaniu zadań domowych i szkolnych. ".repeat(14)}\n\n## Okablowanie\n\nPołącz kable.\n`;
			const value = {
				...facts.readme.value,
				text,
				summary: summariseReadme(text),
			};
			return { ...facts, readme: { ...facts.readme, value } };
		};
		const answered = (answer?: "yes" | "no" | "unsure" | "na") =>
			buildReport(
				polish(),
				{ ...answers, ...(answer ? { "PROG-WORDS-1": answer } : {}) },
				{ ...options, program: wiring },
			);

		it("is a question made from the rule's title, not a rule that could not be read", () => {
			const report = answered();
			const result = report.program?.results[0];
			expect(result?.status).toBe("review");
			expect(result?.review).toEqual({ kind: "question" });
			expect(result?.asks).toBe(
				'Reading the README yourself, does the project meet this rule: "A section on wiring in the README"?',
			);
			expect(result?.fix).toContain("Wiring");
			expect(report.verdict).toBe("undecided");
			// the universal rules that read the same README ask too: one list, the pack's rule last
			expect(report.open).toEqual([
				{
					kind: "question",
					ruleIds: ["README-SETUP", "README-RUN", "PROG-WORDS-1"],
				},
			]);
			expect(report.notChecked).toEqual([]);
		});

		it("yes meets the rule, which is then no longer open", () => {
			const report = answered("yes");
			expect(report.program?.results[0]?.status).toBe("pass");
			expect(report.open).toEqual([
				{ kind: "question", ruleIds: ["README-SETUP", "README-RUN"] },
			]);
		});

		it("no fails a required rule with the advice, and the verdict is needs-changes", () => {
			const report = answered("no");
			expect(report.program?.results[0]?.status).toBe("fail");
			expect(report.program?.results[0]?.fix).toContain("Wiring");
			expect(report.verdict).toBe("needs-changes");
		});

		it("not sure leaves it open and does not apply takes it out", () => {
			expect(answered("unsure").program?.results[0]?.status).toBe("review");
			expect(answered("unsure").verdict).toBe("undecided");
			expect(answered("na").program?.results[0]?.status).toBe("na");
		});

		it("is no question for a README in English that has no such heading: that fails as before", () => {
			const report = buildReport(
				facts,
				{ ...answers, "PROG-WORDS-1": "yes" },
				{ ...options, program: wiring },
			);
			const result = report.program?.results[0];
			expect(result?.status).toBe("fail");
			expect(result?.asks).toBeUndefined();
			expect(result?.answer).toBeUndefined();
		});
	});

	it("carries the pack's page, the day it was read and each rule's own words into the report", () => {
		const report = buildReport(facts, answers, {
			...options,
			program: pack("macondo"),
		});
		expect(report.program?.page).toBe(
			"https://macondo.hackclub.com/docs/submitting-design",
		);
		expect(report.program?.readOn).toBe("2026-12-12");
		const topics = report.program?.results.find(
			(r) => r.ruleId === "PROG-MACONDO-1",
		);
		expect(topics?.title).toBe("The repository has topics");
		expect(topics?.says).toContain("Add topics");
		expect(topics?.page).toBe(
			"https://macondo.hackclub.com/docs/what-is-shipping",
		);
	});

	it("carries the program's status in Hack Club's list and the day it was read, when the pack holds them", () => {
		const report = buildReport(facts, answers, {
			...options,
			program: pack("macondo"),
		});
		expect(report.program?.status).toBe("ended");
		expect(report.program?.statusObserved).toBe("2026-12-17");
		expect(report.program?.endDate).toBe("2026-08-15");
		expect(JSON.parse(JSON.stringify(report)).program.status).toBe("ended");
	});

	it("carries the end date the list gave, and leaves it out when the pack has none", () => {
		const dated = buildReport(facts, answers, {
			...options,
			program: { ...pack("macondo"), endDate: "2026-12-30" },
		});
		expect(dated.program?.endDate).toBe("2026-12-30");
		expect(JSON.parse(JSON.stringify(dated)).program.endDate).toBe(
			"2026-12-30",
		);
		const { endDate, ...undated } = pack("macondo");
		const report = buildReport(facts, answers, {
			...options,
			program: undated,
		});
		expect(report.program).not.toHaveProperty("endDate");
	});

	it("leaves both out for a pack that holds neither", () => {
		const own: ProgramPack = {
			id: "own",
			name: "Own",
			page: "https://example.test/rules",
			readOn: "2026-12-14",
			rules: pack("macondo").rules,
		};
		const report = buildReport(facts, answers, { ...options, program: own });
		expect(report.program).not.toHaveProperty("status");
		expect(report.program).not.toHaveProperty("statusObserved");
	});
});
