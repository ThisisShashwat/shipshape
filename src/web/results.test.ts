import { describe, expect, it } from "vitest";
import type { Why } from "../model/fact.ts";
import type { Result } from "../model/outcome.ts";
import { result } from "../report/test-report.ts";
import {
	answersFilename,
	cliCommand,
	groupResults,
	isBrowserLimit,
	reportFilename,
	rowLabel,
	unreadableHere,
} from "./results.ts";

// Hand-made results (synthetic): the rule ids are real, the findings are not.
const unreadable = (ruleId: string, why: Why): Result =>
	result(ruleId, "review", { review: { kind: "unavailable", why } });

describe("isBrowserLimit", () => {
	it.each([
		[{ reason: "browser-cors" }, true],
		[{ reason: "browser-mixed-content" }, true],
		[{ reason: "browser-unreachable" }, true],
		[{ reason: "timeout" }, false],
		[{ reason: "network", detail: "the browser is offline" }, false],
		[{ reason: "not-found" }, false],
		[{ reason: "rate-limited" }, false],
		[undefined, false],
	] as [Why | undefined, boolean][])("%j is %s", (why, expected) => {
		expect(isBrowserLimit(why)).toBe(expected);
	});
});

describe("rowLabel", () => {
	it.each([
		["pass", "checked", "Checked"],
		["fail", "checked", "Checked"],
		["warn", "checked", "Checked"],
		["na", "checked", "Checked"],
	] as const)("a %s result was %s by data", (status, kind, text) => {
		expect(rowLabel(result("README-PRESENT", status))).toEqual({ kind, text });
	});

	it("an open question needs the person's answer", () => {
		expect(rowLabel(result("PLAY-WORKS", "review"))).toEqual({
			kind: "needs-answer",
			text: "Needs your answer",
		});
	});

	it.each(["pass", "fail", "review", "na"] as const)(
		"a result the person answered says so, whatever its status (%s)",
		(status) => {
			expect(rowLabel(result("PLAY-WORKS", status, { answer: "yes" }))).toEqual(
				{ kind: "answered", text: "Answered by you" },
			);
		},
	);

	it("a page the browser may not read says so, in this browser's words", () => {
		expect(
			rowLabel(unreadable("PLAY-REACHABLE", { reason: "browser-cors" })),
		).toEqual({
			kind: "not-readable",
			text: "Could not be read in this browser",
		});
	});

	it("a site this browser could not reach either way is not called down: it could not be read in this browser", () => {
		expect(
			rowLabel(unreadable("PLAY-REACHABLE", { reason: "browser-unreachable" })),
		).toEqual({
			kind: "not-readable",
			text: "Could not be read in this browser",
		});
	});

	it("a page that could not be read for another reason is not blamed on the browser", () => {
		expect(rowLabel(unreadable("PKG-EXISTS", { reason: "timeout" }))).toEqual({
			kind: "not-readable",
			text: "Could not be read",
		});
	});
});

describe("groupResults", () => {
	const results = [
		result("README-PRESENT", "pass"),
		result("CODE-PUBLIC", "pass"),
		result("README-SETUP", "fail"),
		result("PLAY-WORKS", "review"),
		result("LIC-PRESENT", "warn"),
		result("HW-BOM", "na"),
		result("NOT-A-RULE", "warn"),
	];

	it("groups by area in the order of the guidelines, each with its title", () => {
		const { groups } = groupResults(results);
		expect(groups.map((group) => group.title)).toEqual([
			"Code URL",
			"README",
			"License",
			"Playable URL",
			"Other",
		]);
	});

	it("puts what needs attention first inside an area", () => {
		const readme = groupResults(results).groups.find(
			(group) => group.title === "README",
		);
		expect(readme?.results.map((r) => `${r.ruleId} ${r.status}`)).toEqual([
			"README-SETUP fail",
			"README-PRESENT pass",
		]);
	});

	it("keeps a result of an unknown rule under Other, never missing", () => {
		const other = groupResults(results).groups.find(
			(group) => group.title === "Other",
		);
		expect(other?.results.map((r) => r.ruleId)).toEqual(["NOT-A-RULE"]);
	});

	it("leaves the rules written for other kinds of project out of the groups, and lists them", () => {
		const { groups, notApplicable } = groupResults(results);
		expect(
			groups.flatMap((group) => group.results.map((r) => r.ruleId)),
		).not.toContain("HW-BOM");
		expect(notApplicable.map((r) => r.ruleId)).toEqual(["HW-BOM"]);
	});

	it("keeps a rule the person said does not apply in view, so the answer can be changed", () => {
		const answered = [
			result("PLAY-NO-BUILD", "na", { answer: "na" }),
			result("HW-BOM", "na"),
		];
		const { groups, notApplicable } = groupResults(answered);
		expect(
			groups.flatMap((group) => group.results.map((r) => r.ruleId)),
		).toEqual(["PLAY-NO-BUILD"]);
		expect(notApplicable.map((r) => r.ruleId)).toEqual(["HW-BOM"]);
	});

	it("has no groups for no results", () => {
		expect(groupResults([])).toEqual({ groups: [], notApplicable: [] });
	});
});

describe("answersFilename", () => {
	const named = (codeUrl: string) =>
		answersFilename({ codeUrl, playableUrl: "" });

	it("names the repository, safe as a file name", () => {
		expect(named("https://github.com/Pod4G/hiper/")).toBe(
			"shipshape-answers-github-com-pod4g-hiper.json",
		);
	});

	it("has a name for nonsense", () => {
		expect(named("!!!")).toBe("shipshape-answers-project.json");
	});
});

describe("reportFilename", () => {
	const named = (codeUrl: string) =>
		reportFilename({ codeUrl, playableUrl: "" });

	it("names the repository, safe as a file name", () => {
		expect(named("https://github.com/Pod4G/hiper/")).toBe(
			"shipshape-github-com-pod4g-hiper.json",
		);
		expect(named("github.com/a/b")).toBe("shipshape-github-com-a-b.json");
	});

	it("never holds a path separator or anything odd, and has a name for nonsense", () => {
		expect(named("https://github.com/a/b?x=../../etc")).toMatch(
			/^shipshape-[a-z0-9-]+\.json$/,
		);
		expect(named("!!!")).toBe("shipshape-report.json");
		expect(named("")).toBe("shipshape-report.json");
	});

	it("is kept short", () => {
		expect(
			named(`https://github.com/${"a".repeat(300)}/b`).length,
		).toBeLessThan(100);
	});
});

describe("unreadableHere", () => {
	it("counts the results that only this browser could not read", () => {
		const results = [
			unreadable("PLAY-REACHABLE", { reason: "browser-cors" }),
			unreadable("PKG-EXISTS", { reason: "browser-cors" }),
			unreadable("HOST-WEB-SLOW", { reason: "browser-unreachable" }),
			unreadable("EXT-STORE", { reason: "timeout" }),
			result("README-PRESENT", "pass"),
		];
		expect(unreadableHere(results).map((r) => r.ruleId)).toEqual([
			"PLAY-REACHABLE",
			"PKG-EXISTS",
			"HOST-WEB-SLOW",
		]);
	});
});

describe("cliCommand", () => {
	it("is the command line check for the submission, with each address quoted", () => {
		expect(
			cliCommand({
				codeUrl: "https://github.com/o/r",
				playableUrl: "https://o.github.io/r/",
				screenshotUrl: "https://o.github.io/r/shot.png",
			}),
		).toBe(
			'node dist-cli/shipshape.mjs check "https://github.com/o/r" --playable "https://o.github.io/r/" --screenshot "https://o.github.io/r/shot.png"',
		);
	});

	it("leaves out what was not given", () => {
		expect(
			cliCommand({ codeUrl: "https://github.com/o/r", playableUrl: "" }),
		).toBe('node dist-cli/shipshape.mjs check "https://github.com/o/r"');
	});

	it("keeps the type the person chose", () => {
		expect(
			cliCommand({
				codeUrl: "https://github.com/o/r",
				playableUrl: "",
				types: ["cli", "library"],
			}),
		).toBe(
			'node dist-cli/shipshape.mjs check "https://github.com/o/r" --type cli,library',
		);
	});

	it("keeps the date of the earlier submission, written year-month-day, and nothing else in its place", () => {
		const submission = { codeUrl: "https://github.com/o/r", playableUrl: "" };
		expect(
			cliCommand({ ...submission, previousSubmissionDate: "2026-11-02" }),
		).toBe(
			'node dist-cli/shipshape.mjs check "https://github.com/o/r" --previous 2026-11-02',
		);
		expect(
			cliCommand({ ...submission, previousSubmissionDate: "$(rm -rf x)" }),
		).not.toContain("--previous");
	});

	it("names the program whose rules were checked, and leaves it out for none", () => {
		const submission = {
			codeUrl: "https://github.com/o/r",
			playableUrl: "",
		};
		expect(cliCommand(submission, "macondo")).toBe(
			'node dist-cli/shipshape.mjs check "https://github.com/o/r" --program macondo',
		);
		expect(cliCommand(submission, undefined)).not.toContain("--program");
		expect(cliCommand(submission, "")).not.toContain("--program");
	});

	it("keeps a shell from reading a quote, a dollar sign or a backtick in an address", () => {
		const command = cliCommand({
			codeUrl: 'https://github.com/o/r?x=1&y="2"',
			playableUrl: "https://example.com/$HOME/`id`",
		});
		expect(command).not.toMatch(/\$|`/);
		expect(command.match(/"/g)?.length).toBe(4);
	});

	it("never carries what a shell could run when the text is not an address", () => {
		const command = cliCommand({
			codeUrl: "https://github.com/o/r; rm -rf /",
			playableUrl: "",
		});
		expect(command).toMatch(/^node dist-cli\/shipshape.mjs check "[^"]*"$/);
		expect(command).not.toContain(";");
	});
});
