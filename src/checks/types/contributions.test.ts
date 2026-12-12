// Synthetic: the facts of each case are made by hand.
import { describe, expect, it } from "vitest";
import { parseCodeUrl } from "../../analyse/url.ts";
import { ruleById } from "../../catalogue/index.ts";
import type { Facts } from "../../model/facts.ts";
import type { PullFacts } from "../../model/github.ts";
import type { Outcome } from "../../model/outcome.ts";
import { runCheck } from "../playable-facts.ts";
import { failed, fullSubmission, read, readmeOf } from "../test-facts.ts";
import { contributionChecks } from "./contributions.ts";

const pullUrl = "https://github.com/o/r/pull/7";

const pullFacts = (more: Partial<PullFacts> = {}): PullFacts => ({
	number: 7,
	title: "Add dark mode",
	body: "",
	state: "open",
	merged: false,
	draft: false,
	baseRepo: "o/r",
	changedFiles: 2,
	commits: 1,
	htmlUrl: pullUrl,
	...more,
});

function run(
	id: string,
	playableUrl: string,
	more: Partial<Facts> = {},
	codeUrl = pullUrl,
): Outcome {
	return runCheck(contributionChecks, id, playableUrl, ["contribution"], {
		submission: { ...fullSubmission, codeUrl, playableUrl },
		code: parseCodeUrl(codeUrl),
		...more,
	});
}

const live = "https://o.github.io/r/";

describe("CONTRIB-LINK", () => {
	const link = (pull: Partial<PullFacts>) =>
		run("CONTRIB-LINK", live, { pull: read(pullFacts(pull)) });

	it.each([
		[{ state: "open" as const }, "open"],
		[{ state: "closed" as const, merged: true }, "merged"],
	])("is met for a pull request that is %j", (pull, word) => {
		expect(link(pull)).toMatchObject({
			kind: "met",
			summary: `The pull request is ${word}.`,
			evidence: [
				{
					label: "Pull request",
					url: pullUrl,
					value: expect.stringContaining("Add dark mode"),
				},
			],
		});
	});

	it("is met for a draft that is open, and says it is a draft", () => {
		expect(link({ draft: true })).toMatchObject({
			kind: "met",
			evidence: [{ value: expect.stringContaining("draft") }],
		});
	});

	it("is not met for a pull request that was closed without being merged", () => {
		expect(link({ state: "closed", merged: false })).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("closed and was not merged"),
		});
	});

	it("is not met when the pull request is not found, and unavailable when it could not be read", () => {
		expect(
			run("CONTRIB-LINK", live, { pull: failed({ reason: "not-found" }) }),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("was not found"),
		});
		expect(
			run("CONTRIB-LINK", live, { pull: failed({ reason: "rate-limited" }) })
				.kind,
		).toBe("unavailable");
	});

	it("is not met when the Code URL is a repository and no pull request, and steps aside when it is no repository link", () => {
		expect(
			run("CONTRIB-LINK", live, {}, "https://github.com/o/r"),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("not a link to a pull request"),
		});
		expect(run("CONTRIB-LINK", live, {}, "not a link").kind).toBe(
			"notApplicable",
		);
	});
});

describe("CONTRIB-LIVE", () => {
	const files = {
		pullFiles: read({ paths: ["src/a.ts", "src/b.ts"], truncated: false }),
	};

	it("asks, with the link and the changed paths, in the order of its question", () => {
		const outcome = run("CONTRIB-LIVE", `${live}settings`, files);
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			evidence: [
				{
					value: `${live}settings; changed: src/a.ts; src/b.ts`,
					url: `${live}settings`,
				},
			],
		});
		expect(
			"evidence" in outcome && outcome.evidence.map((e) => e.label),
		).toEqual(ruleById.get("CONTRIB-LIVE")?.question?.evidence);
	});

	it("says when the changed paths could not be read, and when there are many", () => {
		expect(
			run("CONTRIB-LIVE", live, { pullFiles: failed({ reason: "timeout" }) }),
		).toMatchObject({
			evidence: [
				{
					value: expect.stringContaining(
						"not read (the request took too long)",
					),
				},
			],
		});
		expect(
			run("CONTRIB-LIVE", live, {
				pullFiles: read({
					paths: Array.from({ length: 8 }, (_, n) => `f${n}.ts`),
					truncated: true,
				}),
			}),
		).toMatchObject({
			evidence: [
				{
					value: expect.stringContaining("and 3 more (the first 100 files)"),
				},
			],
		});
	});

	it.each([
		["https://github.com/o/r", "a repository page"],
		[pullUrl, "a repository page"],
		["https://github.com/o/r/releases", "a releases page"],
	])(
		"is not met when the link is code, not the live project: %s",
		(link, described) => {
			expect(run("CONTRIB-LIVE", link, files)).toMatchObject({
				kind: "notMet",
				summary: expect.stringContaining(described),
			});
		},
	);

	it("steps aside when there is no web link", () => {
		expect(run("CONTRIB-LIVE", "", files).kind).toBe("notApplicable");
	});
});

describe("CONTRIB-DESC", () => {
	const clear =
		"Adds a dark mode switch to the settings page, so people who read at night can change the colours.";
	const desc = (body: string, description?: string) =>
		run("CONTRIB-DESC", live, {
			pull: read(pullFacts({ body })),
			readme: readmeOf("# Tool\n"),
			submission: {
				...fullSubmission,
				codeUrl: pullUrl,
				playableUrl: live,
				...(description === undefined ? {} : { description }),
			},
		});

	it("is met by a pull request description of ten words or more", () => {
		expect(desc(clear)).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("describes what it adds"),
			evidence: [{ value: "19 words of its own" }, {}],
		});
	});

	it("does not count a template's comments, checklists and headings", () => {
		const template = [
			"<!-- Describe your change here, in a few sentences please, thank you -->",
			"## Description",
			"## Checklist",
			"- [ ] I ran the tests and they pass on my computer today",
			"- [x] I read the contributing guide before sending this change",
			"Adds dark mode.",
		].join("\n");
		expect(desc(template)).toMatchObject({
			kind: "notMet",
			evidence: [{ value: "3 words of its own (10 are needed)" }, {}],
		});
	});

	it("is met by a clear submission description when the pull request says little", () => {
		expect(desc("Fixes #4", clear)).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("the submission's description says"),
			evidence: [{}, { value: "clear (DESC-CLEAR is met)" }],
		});
	});

	it("is not met when both are short or missing, and says which", () => {
		expect(desc("Fixes #4", "dark mode")).toMatchObject({
			kind: "notMet",
			evidence: [{}, { value: "not clear enough (DESC-CLEAR does not pass)" }],
		});
		expect(
			run("CONTRIB-DESC", live, {
				pull: read(pullFacts({ body: "" })),
				readme: readmeOf("# Tool\n"),
				submission: { codeUrl: pullUrl, playableUrl: live },
			}),
		).toMatchObject({
			kind: "notMet",
			evidence: [{}, { value: "none given" }],
		});
	});

	it("steps aside for a Code URL that is no pull request, and is unavailable when the pull request could not be read", () => {
		expect(run("CONTRIB-DESC", live, {}, "https://github.com/o/r").kind).toBe(
			"notApplicable",
		);
		expect(
			run("CONTRIB-DESC", live, { pull: failed({ reason: "timeout" }) }).kind,
		).toBe("unavailable");
	});
});
