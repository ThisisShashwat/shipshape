// Synthetic: the trees, READMEs, repositories and links are written by hand for each case.
import { describe, expect, it } from "vitest";
import type { Facts } from "../model/facts.ts";
import type { CommitFacts } from "../model/github.ts";
import type { Outcome } from "../model/outcome.ts";
import { eligibilityChecks } from "./eligibility.ts";
import { eligibilityFormatChecks } from "./eligibility-format.ts";
import {
	contextOf,
	failed,
	fullSubmission,
	read,
	readmeOf,
	repoFacts,
	treeOf,
} from "./test-facts.ts";

const checks = { ...eligibilityChecks, ...eligibilityFormatChecks };

function run(id: string, more: Partial<Facts> = {}): Outcome {
	const check = checks[id];
	if (!check) throw new Error(`no check for ${id}`);
	return check(
		contextOf({
			repo: read(repoFacts()),
			tree: read(treeOf("main.py")),
			readme: readmeOf("# Project\n\nA small tool.\n"),
			...more,
		}),
	);
}

const evidence = (outcome: Outcome, label: string): string | undefined =>
	"evidence" in outcome
		? outcome.evidence.find((item) => item.label === label)?.value
		: undefined;

const submissionWith = (extra: Partial<Facts["submission"]>) => ({
	submission: { ...fullSubmission, ...extra },
});

describe("ELIG-FORMAT", () => {
	it.each([
		["a Scratch 3 file", ["game.sb3"], ".sb3"],
		["a Scratch 2 file", ["old/game.sb2"], ".sb2"],
		["a Scratch 1 file", ["game.sb"], ".sb"],
		["an mBlock file", ["robot.mblock"], ".mblock"],
		["an App Inventor file", ["app.aia"], ".aia"],
	])("fails %s", (_, paths, extension) => {
		const outcome = run("ELIG-FORMAT", { tree: read(treeOf(...paths)) });
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(`a ${extension} file`),
		});
		expect(outcome).toMatchObject({
			summary: expect.stringContaining(
				"contact the Quality and Integrity team",
			),
		});
	});

	it.each([
		["https://scratch.mit.edu/projects/123", "Scratch"],
		["https://turbowarp.org/123", "TurboWarp"],
		["https://snap.berkeley.edu/snap/snap.html", "Snap!"],
		["https://appinventor.mit.edu/", "MIT App Inventor"],
		["https://ai2.appinventor.mit.edu/#1234", "MIT App Inventor"],
	])("fails the Playable URL %s", (url, site) => {
		const outcome = run("ELIG-FORMAT", submissionWith({ playableUrl: url }));
		expect(outcome).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining(`a link to ${site}`),
		});
		expect(evidence(outcome, `Link to ${site} (Playable URL)`)).toBe(url);
	});

	it("fails a link in the README or in the description", () => {
		expect(
			run("ELIG-FORMAT", {
				readme: readmeOf(
					"# Game\n\nPlay on [Scratch](https://scratch.mit.edu/projects/1).\n",
				),
			}),
		).toMatchObject({ kind: "notMet" });
		expect(
			run(
				"ELIG-FORMAT",
				submissionWith({
					description: "A game at https://scratch.mit.edu/projects/2.",
				}),
			),
		).toMatchObject({ kind: "notMet" });
	});

	it("asks a person about a MakeCode link, which also edits text", () => {
		const outcome = run(
			"ELIG-FORMAT",
			submissionWith({ playableUrl: "https://makecode.microbit.org/_abc" }),
		);
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("written as text code"),
		});
	});

	it("fails rather than asks when both a Scratch file and a MakeCode link are there", () => {
		expect(
			run("ELIG-FORMAT", {
				tree: read(treeOf("a.sb3")),
				...submissionWith({ playableUrl: "https://makecode.com/_abc" }),
			}).kind,
		).toBe("notMet");
	});

	it("is met by a project of text code, and ignores folders of other people's code", () => {
		expect(run("ELIG-FORMAT").kind).toBe("met");
		expect(
			run("ELIG-FORMAT", { tree: read(treeOf("node_modules/x/a.sb3")) }).kind,
		).toBe("met");
	});

	it("says when the file list could not be read and nothing else was found", () => {
		expect(
			run("ELIG-FORMAT", { tree: failed({ reason: "timeout" }) }),
		).toMatchObject({ kind: "unavailable", why: { reason: "timeout" } });
		expect(
			run("ELIG-FORMAT", {
				tree: failed({ reason: "timeout" }),
				...submissionWith({
					playableUrl: "https://scratch.mit.edu/projects/1",
				}),
			}).kind,
		).toBe("notMet");
	});
});

describe("ELIG-NOT-PAID-WORK", () => {
	it("always asks, and says whether the repository is Hack Club's", () => {
		const own = run("ELIG-NOT-PAID-WORK");
		expect(own.kind).toBe("needsPerson");
		expect(
			evidence(
				own,
				"Whether the repository belongs to Hack Club's GitHub organization",
			),
		).toBe("no (owner: o)");
		const club = run("ELIG-NOT-PAID-WORK", {
			repo: read(repoFacts({ owner: "HackClub", fullName: "HackClub/r" })),
		});
		expect(club).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining(
				"belongs to Hack Club's GitHub organization",
			),
		});
		expect(
			evidence(
				club,
				"Whether the repository belongs to Hack Club's GitHub organization",
			),
		).toBe("yes (owner: HackClub)");
	});

	it("still asks when the repository could not be read, from the Code URL's owner", () => {
		const outcome = run("ELIG-NOT-PAID-WORK", {
			repo: failed({ reason: "timeout" }),
		});
		expect(outcome.kind).toBe("needsPerson");
		expect(
			evidence(
				outcome,
				"Whether the repository belongs to Hack Club's GitHub organization",
			),
		).toBe("no (owner: o)");
	});

	it("says so for a Code URL that is not a GitHub repository", () => {
		const outcome = run("ELIG-NOT-PAID-WORK", {
			repo: failed({ reason: "unsupported-host", host: "gitlab.com" }),
			...submissionWith({ codeUrl: "https://gitlab.com/g/p" }),
		});
		expect(
			evidence(
				outcome,
				"Whether the repository belongs to Hack Club's GitHub organization",
			),
		).toContain("not a GitHub repository");
	});
});

describe("ELIG-NOT-SCHOOL", () => {
	it("asks, and shows no hits when there are none", () => {
		const outcome = run("ELIG-NOT-SCHOOL");
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining(
				"No word that points at a school assignment",
			),
		});
		expect(evidence(outcome, "Keyword hits")).toBe("none");
		expect(evidence(outcome, "Repository name")).toBe(
			"not in the form GitHub Classroom gives",
		);
	});

	it("shows the words, a course code and a school it finds", () => {
		const outcome = run("ELIG-NOT-SCHOOL", {
			readme: readmeOf(
				"# Lab\n\nHomework for CS101 at Example University. The assignments are due.\n",
			),
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("may point at a school assignment"),
		});
		expect(evidence(outcome, "Keyword hits")).toBe(
			"words: assignment; homework\ncourse codes: CS101\nschools: university",
		);
	});

	it("reads the description too, and says when the README is missing", () => {
		const outcome = run("ELIG-NOT-SCHOOL", {
			readme: failed({ reason: "not-found" }),
			...submissionWith({ description: "My final project for class." }),
		});
		expect(evidence(outcome, "Keyword hits")).toBe(
			"words: final project for (the repository has no README)",
		);
	});

	it("notices a repository named in the form GitHub Classroom gives", () => {
		const outcome = run("ELIG-NOT-SCHOOL", {
			repo: read(
				repoFacts({
					owner: "sam",
					name: "lab-3-sam",
					fullName: "sam/lab-3-sam",
				}),
			),
		});
		expect(outcome).toMatchObject({
			summary: expect.stringContaining("repository's name"),
		});
		expect(evidence(outcome, "Repository name")).toBe(
			'"lab-3-sam" is in the form GitHub Classroom gives (assignment-username)',
		);
	});

	it("does not take a repository named after its owner for a Classroom one", () => {
		const outcome = run("ELIG-NOT-SCHOOL", {
			repo: read(repoFacts({ owner: "sam", name: "sam", fullName: "sam/sam" })),
		});
		expect(evidence(outcome, "Repository name")).toBe(
			"not in the form GitHub Classroom gives",
		);
	});
});

describe("ELIG-NOT-EXT-HACKATHON", () => {
	it("asks, and shows no hits when there are none", () => {
		const outcome = run("ELIG-NOT-EXT-HACKATHON");
		expect(outcome.kind).toBe("needsPerson");
		expect(evidence(outcome, "Keyword hits")).toBe("none");
		expect(evidence(outcome, "Links to hackathon sites")).toBe("none");
		expect(evidence(outcome, "Repository topics")).toBe(
			"none about a hackathon",
		);
	});

	it("shows a hackathon word, a Devpost link and a topic", () => {
		const outcome = run("ELIG-NOT-EXT-HACKATHON", {
			readme: readmeOf(
				"# App\n\nBuilt at the Example Hackathon. See [Devpost](https://devpost.com/software/app).\n",
			),
			repo: read(repoFacts({ topics: ["react", "Hackathon"] })),
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("points at a hackathon"),
		});
		expect(evidence(outcome, "Keyword hits")).toBe("hackathon; built at");
		expect(evidence(outcome, "Links to hackathon sites")).toBe(
			"https://devpost.com/software/app",
		);
		expect(evidence(outcome, "Repository topics")).toBe("Hackathon");
	});

	it("asks the follow-up in either case", () => {
		for (const outcome of [
			run("ELIG-NOT-EXT-HACKATHON"),
			run("ELIG-NOT-EXT-HACKATHON", {
				readme: readmeOf("# x\n\nA hackathon entry.\n"),
			}),
		]) {
			expect(outcome).toMatchObject({
				summary: expect.stringContaining(
					"registered in a Hack Club program before the hackathon began",
				),
			});
		}
	});

	it("says when the topics could not be read", () => {
		expect(
			evidence(
				run("ELIG-NOT-EXT-HACKATHON", {
					repo: failed({ reason: "rate-limited" }),
				}),
				"Repository topics",
			),
		).toBe("not known (GitHub's request limit is used up)");
	});
});

describe("ELIG-ORIGINAL", () => {
	const commits = (): CommitFacts => ({
		count: 2,
		recent: [],
		oldest: {
			sha: "a",
			authoredAt: "2026-01-01T00:00:00Z",
			committedAt: "2026-01-01T00:00:00Z",
			subject: "init",
			filesChanged: 3,
		},
	});

	it("asks, and says what is known: a fork, the README match, the first commit, the words", () => {
		const outcome = run("ELIG-ORIGINAL", {
			repo: read(repoFacts({ forkOf: "someone/original" })),
			commits: read(commits()),
			tree: read(treeOf("a.py", "b.py", "c.py", "d.py")),
			readme: readmeOf(
				"# Clone\n\nA clone of a game, following along with a tutorial.\n",
			),
		});
		expect(outcome).toMatchObject({
			kind: "needsPerson",
			summary: expect.stringContaining("cannot tell whose work it is"),
		});
		expect(evidence(outcome, "Fork or template origin")).toBe(
			"a fork of someone/original",
		);
		expect(evidence(outcome, "First-commit share")).toBe(
			"75% of the 4 files in the repository now were in the first commit",
		);
		expect(evidence(outcome, "Words in the name or README")).toBe(
			"tutorial; clone of; following along",
		);
		expect(evidence(outcome, "README match")).toBe("no starter text matched");
	});

	it("says a template origin, and a project that is neither", () => {
		expect(
			evidence(
				run("ELIG-ORIGINAL", {
					repo: read(repoFacts({ templateOf: "o/starter" })),
				}),
				"Fork or template origin",
			),
		).toBe("made from the template o/starter");
		expect(evidence(run("ELIG-ORIGINAL"), "Fork or template origin")).toBe(
			"neither a fork nor made from a template",
		);
	});

	it("shows a README that is a starter's unchanged text", () => {
		const outcome = run("ELIG-ORIGINAL", {
			readme: readmeOf(
				"# React + Vite\n\nThis template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.\n\nCurrently, two official plugins are available:\n",
			),
		});
		expect(evidence(outcome, "README match")).toContain(
			"of the README's words are that starter's text",
		);
	});

	it("still asks when the history, the file list or the README could not be read, and says so", () => {
		const outcome = run("ELIG-ORIGINAL", {
			repo: failed({ reason: "timeout" }),
			commits: failed({ reason: "rate-limited" }),
			readme: failed({ reason: "not-found" }),
		});
		expect(outcome.kind).toBe("needsPerson");
		expect(evidence(outcome, "Fork or template origin")).toBe(
			"not known (the request took too long)",
		);
		expect(evidence(outcome, "First-commit share")).toBe(
			"not known (GitHub's request limit is used up)",
		);
		expect(evidence(outcome, "README match")).toBe(
			"the repository has no README",
		);
	});

	it("says the first commit's files are not known when they could not be read", () => {
		const unknown = commits();
		const { filesChanged: _, ...withoutFiles } = unknown.oldest ?? {
			sha: "a",
			authoredAt: "",
			committedAt: "",
			subject: "",
		};
		expect(
			evidence(
				run("ELIG-ORIGINAL", {
					commits: read({ ...unknown, oldest: withoutFiles }),
					tree: read(treeOf("a.py")),
				}),
				"First-commit share",
			),
		).toContain("not known (the first commit's files");
	});
});
