import { describe, expect, it } from "vitest";
import { programs } from "../catalogue/programs/index.ts";
import { ownCopy } from "../catalogue/programs/test-packs.ts";
import { webAppUrl } from "../catalogue/web-app.ts";
import {
	fixtureFolder,
	imagesFolder,
	loadFixtures,
	pagesFolder,
	registriesFolder,
} from "../fetch/fixture-disk.ts";
import type { ProgramPack } from "../model/program.ts";
import { submissionFromHash } from "../report/form-link.ts";
import { actionInputs, failOnValues } from "./action-command.ts";
import { runWith } from "./test-io.ts";

// `shipshape action` on recorded repositories, with the environment a GitHub Actions job gives it.
// The summary and output files are in the test's map of files, so nothing touches the machine.

async function recorded() {
	return loadFixtures([
		fixtureFolder("ramazancetinkaya__snake-game"),
		fixtureFolder("ThisisShashwat__shipshape"),
		pagesFolder,
		imagesFolder,
		registriesFolder,
	]);
}

const job = {
	GITHUB_REPOSITORY: "ramazancetinkaya/snake-game",
	GITHUB_SERVER_URL: "https://github.com",
	GITHUB_STEP_SUMMARY: "/job/summary.md",
	GITHUB_OUTPUT: "/job/output.txt",
	GITHUB_TOKEN: "ghs_the_jobs_own_token",
};

/** The shipshape repository's own recording: no failure, a warning (no license), questions that wait for a person. */
const waiting = {
	...job,
	GITHUB_REPOSITORY: "ThisisShashwat/shipshape",
	[actionInputs.playableUrl]: "https://thisisshashwat.github.io/shipshape/",
	[actionInputs.screenshotUrl]:
		"https://raw.githubusercontent.com/ThisisShashwat/shipshape/main/docs/screenshot.png",
	[actionInputs.description]:
		"Checks whether a project is ready to ship to a Hack Club YSWS program, and says exactly what to fix.",
};

const outputsOf = (files: Record<string, string>) =>
	Object.fromEntries(
		(files["/job/output.txt"] ?? "")
			.split("\n")
			.filter(Boolean)
			.map((line) => line.split("=") as [string, string]),
	);

async function action(
	env: Record<string, string | undefined>,
	files: Record<string, string> = {},
) {
	return runWith(["action"], {
		env,
		files,
		deps: { transport: await recorded() },
	});
}

describe("action: a project that needs changes", () => {
	it("prints the report to the log, fails the job with the verdict's exit status, and says why in an annotation", async () => {
		const result = await action(job);
		expect(result.code).toBe(1);
		expect(result.out).toContain("Verdict: Needs changes");
		expect(result.out).toContain("Failed (");
		expect(result.out).toContain(
			"::error title=shipshape::The verdict is needs-changes, so this job fails (fail-on is required).",
		);
		expect(result.err).toBe("");
	});

	it("adds the full Markdown report and the review comment to the job summary", async () => {
		const { files } = await action(job);
		const summary = files["/job/summary.md"] ?? "";
		expect(summary).toContain("# shipshape report");
		expect(summary).toContain("## Review comment to paste");
		expect(summary).toContain("https://github.com/ramazancetinkaya/snake-game");
	});

	it("opens the job summary with a link to the web app that fills the form with the repository, and nothing the job holds in secret", async () => {
		const { files } = await action(job);
		const summary = files["/job/summary.md"] ?? "";
		const link = /^\[Open this project in the web app\]\((\S+)\)/.exec(
			summary,
		)?.[1];
		expect(link?.startsWith(`${webAppUrl}#/check?`)).toBe(true);
		expect(submissionFromHash(link?.slice(webAppUrl.length) ?? "")).toEqual({
			codeUrl: "https://github.com/ramazancetinkaya/snake-game",
			playableUrl: "",
		});
		expect(link).not.toContain(job.GITHUB_TOKEN);
	});

	it("puts every input of the job in the link, so the web app checks what the job checked", async () => {
		const { files } = await action({
			...waiting,
			[actionInputs.types]: "web-app",
		});
		const summary = files["/job/summary.md"] ?? "";
		const link = /^\[Open this project in the web app\]\((\S+)\)/.exec(
			summary,
		)?.[1];
		expect(submissionFromHash(link?.slice(webAppUrl.length) ?? "")).toEqual({
			codeUrl: "https://github.com/ThisisShashwat/shipshape",
			playableUrl: waiting[actionInputs.playableUrl],
			screenshotUrl: waiting[actionInputs.screenshotUrl],
			description: waiting[actionInputs.description],
			types: ["web-app"],
		});
	});

	it("sets the verdict and the counts as outputs", async () => {
		const { files } = await action(job);
		const outputs = outputsOf(files);
		// the names action.yml gives as outputs (src/action.test.ts keeps that file to the same list)
		expect(Object.keys(outputs)).toEqual([
			"verdict",
			"failed",
			"warnings",
			"waiting",
		]);
		expect(outputs.verdict).toBe("needs-changes");
		expect(Number(outputs.failed)).toBeGreaterThan(0);
		expect(Number(outputs.warnings)).toBeGreaterThanOrEqual(0);
		expect(Number(outputs.waiting)).toBeGreaterThanOrEqual(0);
	});

	it("adds to the files of the job and never replaces what other steps wrote", async () => {
		const { files } = await action(job, {
			"/job/summary.md": "## An earlier step\n\n",
			"/job/output.txt": "earlier=1\n",
		});
		expect(files["/job/summary.md"]).toMatch(
			/^## An earlier step\n\n\[Open this project in the web app\]\(.+\)[^\n]*\n\n# shipshape/,
		);
		expect(files["/job/output.txt"]).toMatch(
			/^earlier=1\nverdict=needs-changes\n/,
		);
	});

	it("does not fail the job for fail-on never, and still reports", async () => {
		const result = await action({ ...job, [actionInputs.failOn]: "never" });
		expect(result.code).toBe(0);
		expect(result.out).not.toContain("::error");
		expect(outputsOf(result.files).verdict).toBe("needs-changes");
	});

	it("reads fail-on in any case, and an empty one as required", async () => {
		expect(
			(await action({ ...job, [actionInputs.failOn]: "NEVER" })).code,
		).toBe(0);
		expect((await action({ ...job, [actionInputs.failOn]: "" })).code).toBe(1);
	});

	it("writes nothing to a file the job did not name", async () => {
		const { GITHUB_STEP_SUMMARY: _s, GITHUB_OUTPUT: _o, ...bare } = job;
		const result = await action(bare);
		expect(result.code).toBe(1);
		expect(Object.keys(result.files)).toEqual([]);
	});
});

describe("action: a project that is not failing", () => {
	it("leaves the job passing when only questions wait for a person, and says so in the verdict output", async () => {
		const result = await action(waiting);
		expect(result.code).toBe(0);
		expect(outputsOf(result.files).verdict).toBe("undecided");
		expect(Number(outputsOf(result.files).waiting)).toBeGreaterThan(0);
		expect(result.out).not.toContain("::error");
	});

	it("fails the job on a warning only for fail-on warnings", async () => {
		const warned = await action({
			...waiting,
			[actionInputs.failOn]: "warnings",
		});
		expect(warned.code).toBe(1);
		expect(Number(outputsOf(warned.files).warnings)).toBeGreaterThan(0);
		expect(warned.out).toContain(
			"::error title=shipshape::The verdict is undecided, so this job fails (fail-on is warnings).",
		);
		const required = await action({
			...waiting,
			[actionInputs.failOn]: "required",
		});
		expect(required.code).toBe(0);
	});
});

describe("action: the inputs", () => {
	it("checks against a program when one is named, and fails the job on a required rule of it", async () => {
		const result = await action({ ...waiting, [actionInputs.program]: "spud" });
		expect(result.code).toBe(1);
		expect(result.files["/job/summary.md"]).toContain(
			"## Rules of You Spud, We Spud",
		);
		expect(outputsOf(result.files).verdict).toBe("needs-changes");
	});

	// A pack someone wrote, as a file the job's checkout has (synthetic: a built-in pack under another id).
	const spudFile = JSON.stringify(ownCopy(programs[4] as ProgramPack));

	it("checks against a pack file in the job's files, and fails the job on a required rule of it", async () => {
		const result = await action(
			{ ...waiting, [actionInputs.programFile]: "packs/spud.json" },
			{ "packs/spud.json": spudFile },
		);
		expect(result.err).toBe("");
		expect(result.code).toBe(1);
		const summary = result.files["/job/summary.md"] ?? "";
		expect(summary).toContain("## Rules of You Spud, We Spud");
		expect(summary).toContain("PROG-MYSPUD-4");
		expect(outputsOf(result.files).verdict).toBe("needs-changes");
	});

	it("takes an empty pack file input as none", async () => {
		const { files } = await action({
			...job,
			[actionInputs.programFile]: "  ",
		});
		expect(files["/job/summary.md"]).not.toContain("## Rules of");
	});

	it("takes the project type the person gave", async () => {
		const { files } = await action({
			...job,
			[actionInputs.types]: "game-web,web-app",
		});
		expect(files["/job/summary.md"]).toContain(
			"Project type: game-web, web-app (chosen by the person)",
		);
	});

	it("takes the description, and leaves out what is empty", async () => {
		const { files } = await action({
			...job,
			[actionInputs.description]: "A snake game for the browser.",
			[actionInputs.playableUrl]: "  ",
		});
		const summary = files["/job/summary.md"] ?? "";
		expect(summary).toContain("Description: A snake game for the browser.");
		expect(summary).toContain("Playable URL: not given");
	});

	it("checks the repository the job runs in, as a github.com address built from GITHUB_REPOSITORY", async () => {
		const { files } = await action(waiting);
		const summary = files["/job/summary.md"] ?? "";
		expect(summary).toContain("https://github.com/ThisisShashwat/shipshape");
		expect(summary).not.toContain("snake-game");
	});
});

describe("action: what stops it before any request", () => {
	it.each([
		[
			{ ...job, GITHUB_REPOSITORY: undefined },
			/GITHUB_REPOSITORY \(owner\/name\) is not set/,
		],
		[{ ...job, GITHUB_REPOSITORY: "no-slash" }, /GITHUB_REPOSITORY/],
		[{ ...job, GITHUB_REPOSITORY: "a/b/c" }, /GITHUB_REPOSITORY/],
		[
			{ ...job, GITHUB_SERVER_URL: "https://github.example.test" },
			/github.com only, and this job runs on https:\/\/github.example.test/,
		],
		[
			{ ...job, [actionInputs.failOn]: "sometimes" },
			/fail-on takes required, warnings, never, and got 'sometimes'/,
		],
		[
			{ ...job, [actionInputs.types]: "spaceship" },
			/'spaceship' is not a project type/,
		],
		[
			{ ...job, [actionInputs.program]: "nope" },
			/'nope' is not a program shipshape has rules for/,
		],
		[
			{
				...job,
				[actionInputs.program]: "spud",
				[actionInputs.programFile]: "pack.json",
			},
			/Choose one of program and program-file, not both\./,
		],
		[
			{ ...job, [actionInputs.programFile]: "nope.json" },
			/the program file nope\.json cannot be read/,
		],
	])(
		"%j says what is wrong, exits 4 and prints nothing else",
		async (env, message) => {
			const result = await runWith(["action"], { env });
			expect(result.code).toBe(4);
			expect(result.out).toBe("");
			expect(result.err).toMatch(message);
			expect(result.files).toEqual({});
		},
	);

	it("takes no argument and no option", async () => {
		expect((await runWith(["action", "x"])).err).toMatch(
			/action takes no argument/,
		);
		expect((await runWith(["action", "--playable", "x"])).err).toMatch(
			/--playable is an option of the check command/,
		);
	});
});

describe("action: when the check could not run", () => {
	const limited = () =>
		new Response("{}", {
			status: 403,
			headers: {
				"x-ratelimit-limit": "60",
				"x-ratelimit-remaining": "0",
				"x-ratelimit-reset": String(Date.parse("2026-12-12T13:00:00Z") / 1000),
			},
		});

	it("exits 4 with the reason, writes no summary, and does not call a limit a failure of the project", async () => {
		const fetchStub = (async () => limited()) as typeof fetch;
		const result = await runWith(["action"], {
			env: job,
			deps: { fetch: fetchStub },
		});
		expect(result.code).toBe(4);
		expect(result.out).toBe("");
		expect(result.err).toContain(
			"the check could not run: the repository could not be read:",
		);
		expect(result.files).toEqual({});
	});
});

describe("the settings of the action", () => {
	it("are the inputs the help names, and the values fail-on takes", () => {
		expect(Object.values(actionInputs).sort()).toEqual([
			"INPUT_DESCRIPTION",
			"INPUT_FAIL_ON",
			"INPUT_PLAYABLE_URL",
			"INPUT_PROGRAM",
			"INPUT_PROGRAM_FILE",
			"INPUT_SCREENSHOT_URL",
			"INPUT_TYPES",
		]);
		expect(failOnValues).toEqual(["required", "warnings", "never"]);
	});
});
