import { describe, expect, it } from "vitest";
import {
	fixtureFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import {
	type CheckForm,
	checkProject,
	formOf,
	submissionKey,
	submissionOf,
	withAnswers,
} from "./check-run.ts";

const form = (more: Partial<CheckForm> = {}): CheckForm => ({
	codeUrl: "https://github.com/pod4g/hiper",
	playableUrl: "https://www.npmjs.com/package/hiper",
	screenshotUrl: "",
	description: "",
	previousSubmissionDate: "",
	type: "",
	...more,
});

describe("submissionOf", () => {
	it("trims the addresses and leaves out what was not typed", () => {
		expect(
			submissionOf(
				form({ codeUrl: "  https://github.com/o/r \n", playableUrl: " " }),
			),
		).toEqual({ codeUrl: "https://github.com/o/r", playableUrl: "" });
	});

	it("keeps the screenshot, the description and the chosen type when given", () => {
		expect(
			submissionOf(
				form({
					screenshotUrl: " https://example.com/s.png ",
					description: "  A tool.  ",
					type: "cli",
				}),
			),
		).toEqual({
			codeUrl: "https://github.com/pod4g/hiper",
			playableUrl: "https://www.npmjs.com/package/hiper",
			screenshotUrl: "https://example.com/s.png",
			description: "A tool.",
			types: ["cli"],
		});
	});
});

describe("formOf", () => {
	it("is the form a person would fill in to check the submission", () => {
		expect(
			formOf({
				codeUrl: "https://github.com/o/r",
				playableUrl: "https://r.example.test/",
				screenshotUrl: "https://r.example.test/s.png",
				description: "A tool.",
				types: ["cli"],
				previousSubmissionDate: "2026-11-02",
			}),
		).toEqual({
			codeUrl: "https://github.com/o/r",
			playableUrl: "https://r.example.test/",
			screenshotUrl: "https://r.example.test/s.png",
			description: "A tool.",
			previousSubmissionDate: "2026-11-02",
			type: "cli",
		});
	});

	it("leaves what the submission lacks empty, and no type when there are several or none", () => {
		const base = { codeUrl: "https://github.com/o/r", playableUrl: "" };
		expect(formOf(base)).toEqual({
			...base,
			screenshotUrl: "",
			description: "",
			previousSubmissionDate: "",
			type: "",
		});
		expect(formOf({ ...base, types: ["cli", "library"] }).type).toBe("");
	});

	it("round-trips through submissionOf", () => {
		const submission = {
			codeUrl: "https://github.com/o/r",
			playableUrl: "https://r.example.test/",
			description: "A tool.",
			types: ["web-app" as const],
			previousSubmissionDate: "2026-11-02",
		};
		expect(submissionOf(formOf(submission))).toEqual(submission);
	});
});

describe("the date of an earlier submission", () => {
	it("goes into the submission when it is a real date", () => {
		expect(
			submissionOf(form({ previousSubmissionDate: " 2026-11-02 " })),
		).toMatchObject({ previousSubmissionDate: "2026-11-02" });
	});

	it.each(["", "   ", "2026-02-30", "yesterday", "02/11/2026"])(
		"is left out when it is %j",
		(previousSubmissionDate) => {
			expect(submissionOf(form({ previousSubmissionDate }))).not.toHaveProperty(
				"previousSubmissionDate",
			);
		},
	);

	it("does not change which project the answers are kept for", () => {
		expect(
			submissionKey(
				submissionOf(form({ previousSubmissionDate: "2026-11-02" })),
			),
		).toBe(submissionKey(submissionOf(form())));
	});
});

describe("submissionKey", () => {
	const key = (more: Partial<CheckForm>) =>
		submissionKey(submissionOf(form(more)));

	it("is the same for the same project written differently", () => {
		expect(key({})).toBe(
			key({
				codeUrl: "http://www.github.com/POD4G/hiper/",
				playableUrl: "https://npmjs.com/package/hiper/",
			}),
		);
	});

	it("differs when the repository, the Playable URL or the screenshot differs", () => {
		const keys = new Set([
			key({}),
			key({ codeUrl: "https://github.com/pod4g/other" }),
			key({ playableUrl: "https://www.npmjs.com/package/other" }),
			key({ screenshotUrl: "https://example.com/shot.png" }),
		]);
		expect(keys.size).toBe(4);
	});

	it("does not depend on the description or the project type", () => {
		expect(key({ description: "A tool.", type: "cli" })).toBe(key({}));
	});
});

describe("checkProject", () => {
	const now = () => new Date("2026-12-12T12:00:00Z");

	it("gives the submission, the report and the facts of a finished check", async () => {
		const transport = await loadFixtures([
			fixtureFolder("pod4g__hiper"),
			pagesFolder,
			registriesFolder,
		]);
		const state = await checkProject(form(), transport, { now });
		expect(state.status).toBe("done");
		if (state.status !== "done") return;
		expect(state.submission.codeUrl).toBe("https://github.com/pod4g/hiper");
		expect(state.report.verdict).toBeDefined();
		expect(state.report.generatedAt).toBe("2026-12-12T12:00:00.000Z");
		expect(state.facts.repo?.ok).toBe(true);
	});

	it("applies the answers kept for this project, and only this one", async () => {
		const transport = await loadFixtures([
			fixtureFolder("pod4g__hiper"),
			pagesFolder,
			registriesFolder,
		]);
		const kept = {
			[submissionKey(submissionOf(form()))]: { "PLAY-WORKS": "yes" as const },
			"github.com/other/project||": { "PLAY-WORKS": "no" as const },
		};
		const state = await checkProject(form(), transport, { now, answers: kept });
		if (state.status !== "done") throw new Error("the check did not finish");
		const works = state.report.results.find((r) => r.ruleId === "PLAY-WORKS");
		expect(works).toMatchObject({ status: "pass", answer: "yes" });
	});

	it("applies new answers to a finished check without asking anything again", async () => {
		const transport = await loadFixtures([
			fixtureFolder("pod4g__hiper"),
			pagesFolder,
			registriesFolder,
		]);
		const first = await checkProject(form(), transport, { now });
		if (first.status !== "done") throw new Error("the check did not finish");
		const asked = transport.requested.length;
		const second = withAnswers(first, { "PLAY-WORKS": "no" }, { now });
		expect(transport.requested).toHaveLength(asked);
		expect(second.facts).toBe(first.facts);
		expect(second.submission).toBe(first.submission);
		const works = second.report.results.find((r) => r.ruleId === "PLAY-WORKS");
		expect(works).toMatchObject({ status: "fail", answer: "no" });
		// The same as checking from the start with that answer.
		const fresh = await checkProject(form(), transport, {
			now,
			answers: { [submissionKey(first.submission)]: { "PLAY-WORKS": "no" } },
		});
		if (fresh.status !== "done") throw new Error("the check did not finish");
		expect(second.report).toEqual(fresh.report);
	});

	describe("with the check on view", () => {
		const recorded = () =>
			loadFixtures([
				fixtureFolder("pod4g__hiper"),
				pagesFolder,
				registriesFolder,
			]);
		const github = (urls: string[]) =>
			urls.filter(
				(url) =>
					url.startsWith("https://api.github.com/") ||
					url.startsWith("https://raw.githubusercontent.com/"),
			);
		const done = async (more: Partial<CheckForm>) => {
			const state = await checkProject(form(more), await recorded(), { now });
			if (state.status !== "done") throw new Error("the check did not finish");
			return state;
		};

		it("asks GitHub for the releases alone when only the project type changed, and ends with the report of a fresh check", async () => {
			const onView = await done({ type: "web-app" });
			const transport = await recorded();
			const changed = await checkProject(form({ type: "cli" }), transport, {
				now,
				previous: onView,
			});
			const fresh = await done({ type: "cli" });
			if (changed.status !== "done")
				throw new Error("the check did not finish");
			expect(github(transport.requested)).toEqual([
				"https://api.github.com/repos/pod4g/hiper/releases?per_page=100",
			]);
			expect(changed.report.results).toEqual(fresh.report.results);
			expect(changed.report.verdict).toBe(fresh.report.verdict);
		});

		it("starts from nothing when the type is the same, since the repository may have been edited", async () => {
			const onView = await done({ type: "cli" });
			const transport = await recorded();
			await checkProject(form({ type: "cli" }), transport, {
				now,
				previous: onView,
			});
			const fresh = await recorded();
			await checkProject(form({ type: "cli" }), fresh, { now });
			expect(github(transport.requested)).toHaveLength(
				github(fresh.requested).length,
			);
			expect(github(transport.requested).length).toBeGreaterThan(1);
		});

		it("starts from nothing for another project, even when the type changed", async () => {
			const onView = await done({ type: "web-app", playableUrl: "" });
			const transport = await recorded();
			await checkProject(form({ type: "cli" }), transport, {
				now,
				previous: onView,
			});
			const fresh = await recorded();
			await checkProject(form({ type: "cli" }), fresh, { now });
			expect(github(transport.requested)).toHaveLength(
				github(fresh.requested).length,
			);
		});

		it("takes a type chosen where none was as a change of type", async () => {
			const onView = await done({});
			const transport = await recorded();
			await checkProject(form({ type: "library" }), transport, {
				now,
				previous: onView,
			});
			// A library's entry file is read; the repository, its tree and its README are not.
			expect(github(transport.requested)).not.toContain(
				"https://api.github.com/repos/pod4g/hiper",
			);
			expect(github(transport.requested).length).toBeLessThan(3);
		});
	});

	it("says what went wrong when something unforeseen breaks, instead of rejecting", async () => {
		const transport = await loadFixtures([fixtureFolder("pod4g__hiper")]);
		const state = await checkProject(form(), transport, {
			now: () => {
				throw new Error("the clock broke");
			},
		});
		expect(state).toEqual({
			status: "failed",
			message: "the clock broke",
		});
	});
});
