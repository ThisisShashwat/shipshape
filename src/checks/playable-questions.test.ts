import { describe, expect, it } from "vitest";
import { ruleById } from "../catalogue/index.ts";
import type { Facts } from "../model/facts.ts";
import type { Outcome } from "../model/outcome.ts";
import { probeOf, runCheck, secondsTo } from "./playable-facts.ts";
import { playableQuestionChecks } from "./playable-questions.ts";
import { failed, read, readmeOf, treeOf } from "./test-facts.ts";

// Every README, tree and release here is made up (synthetic): each holds one thing a rule shows.
const hosted = "https://app.example.com/play";

function run(
	id: string,
	link: string,
	more: Partial<Facts> = {},
	codeUrl = "https://github.com/o/r",
) {
	return runCheck(playableQuestionChecks, id, link, ["web-app"], {
		submission: {
			codeUrl,
			playableUrl: link,
			screenshotUrl: "https://o.github.io/r/shot.png",
			description: "A small tool that does one useful thing.",
		},
		...more,
	});
}

const labels = (id: string) => ruleById.get(id)?.question?.evidence ?? [];

/** The question an outcome asks: the evidence must carry the catalogue's labels, in its order. */
function asked(id: string, outcome: Outcome) {
	expect(outcome.kind, JSON.stringify(outcome)).toBe("needsPerson");
	if (outcome.kind !== "needsPerson") throw new Error("expected a question");
	expect(outcome.evidence.map((item) => item.label)).toEqual(labels(id));
	return outcome;
}

const evidenceValue = (outcome: Outcome, label: string) =>
	outcome.kind === "needsPerson" || outcome.kind === "met"
		? outcome.evidence.find((item) => item.label === label)?.value
		: undefined;

const release = (...files: [string, number?][]) => ({
	releases: read({
		releases: [
			{
				tag: "v1.0",
				draft: false,
				prerelease: false,
				assets: files.map(([name, size]) => ({
					name,
					size: size ?? 1000,
					contentType: "application/octet-stream",
					downloads: 0,
				})),
			},
		],
		truncated: false,
	}),
});

describe("PLAY-NOT-ALGO", () => {
	const algo = (more: Partial<Facts> = {}, codeUrl?: string, link = hosted) =>
		run("PLAY-NOT-ALGO", link, more, codeUrl);

	it("a link on an algorithm site fails without a question", () => {
		expect(
			algo({}, undefined, "https://leetcode.com/problems/two-sum/"),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("LeetCode"),
		});
		expect(algo({}, "https://codeforces.com/contest/1")).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("Codeforces"),
		});
	});

	it.each([
		["https://github.com/o/leetcode-solutions", "leetcode"],
		["https://github.com/o/DSA_practice", "dsa"],
		["https://github.com/o/advent-of-code-2025", "advent of code"],
		["https://github.com/o/problem-set-3", "problem set"],
		["https://github.com/o/my-solutions", "solutions"],
	])("a repository named %s asks the question", (codeUrl, word) => {
		const result = asked("PLAY-NOT-ALGO", algo({}, codeUrl));
		expect(result.summary).toContain(`"${word}"`);
		expect(evidenceValue(result, "Repository name")).toBe(
			codeUrl.split("/").at(-1),
		);
	});

	it("a word counts only as a whole word", () => {
		expect(algo({}, "https://github.com/o/solutionsmith-app").kind).toBe("met");
		expect(algo({}, "https://github.com/o/mydsatool").kind).toBe("met");
	});

	it("a README title with such a word asks the question", () => {
		const result = asked(
			"PLAY-NOT-ALGO",
			algo({ readme: readmeOf("# My Codeforces Solutions\n\nstuff") }),
		);
		expect(evidenceValue(result, "README title")).toBe(
			"My Codeforces Solutions",
		);
	});

	it("five or more files named like problem numbers ask the question, and four do not", () => {
		const five = treeOf(
			"0001-two-sum.py",
			"0002-add-two-numbers.py",
			"problem3.cpp",
			"src/q4.java",
			"day5.js",
			"main.py",
			"README.md",
		);
		const result = asked("PLAY-NOT-ALGO", algo({ tree: read(five) }));
		expect(
			evidenceValue(result, "File names that look like problem numbers"),
		).toBe(
			"5 files of 6 source files, such as 0001-two-sum.py, 0002-add-two-numbers.py, problem3.cpp",
		);
		const four = treeOf(
			"0001-a.py",
			"0002-b.py",
			"0003-c.py",
			"0004-d.py",
			"app.py",
		);
		expect(algo({ tree: read(four) }).kind).toBe("met");
	});

	describe("numbered files only count when they are most of the code", () => {
		const numbered = (count: number, name = (n: number) => `${n}_level.js`) =>
			Array.from({ length: count }, (_, i) => `games/${name(i + 1)}`);
		const others = (count: number) =>
			Array.from({ length: count }, (_, i) => `src/part${i}.ts`);

		it("a project with a few numbered game levels among much code is met, and the evidence says how few", () => {
			const result = algo({
				tree: read(treeOf(...numbered(15), ...others(400))),
			});
			expect(result.kind).toBe("met");
			expect(
				evidenceValue(result, "File names that look like problem numbers"),
			).toBe(
				"15 files of 415 source files, such as 1_level.js, 2_level.js, 3_level.js",
			);
		});

		it("database migrations are not counted, as problems or as code", () => {
			const migrations = Array.from(
				{ length: 8 },
				(_, i) => `app/migrations/000${i + 1}_auto.py`,
			);
			const result = algo({
				tree: read(
					treeOf(
						...migrations,
						"db/migrate/0001_create.rb",
						...Array.from({ length: 20 }, (_, i) => `app/view${i}.py`),
					),
				),
			});
			expect(result.kind).toBe("met");
			expect(
				evidenceValue(result, "File names that look like problem numbers"),
			).toBe("none");
		});

		it("a third of the source files asks, and a little less does not", () => {
			expect(
				algo({ tree: read(treeOf(...numbered(5), ...others(10))) }).kind,
			).toBe("needsPerson");
			expect(
				algo({ tree: read(treeOf(...numbered(5), ...others(11))) }).kind,
			).toBe("met");
		});

		it("a pile that is nearly all problem files asks, with the share in the question", () => {
			const files = [
				...numbered(120, (n) => `${String(n).padStart(4, "0")}-sum.py`),
				"main.py",
			];
			const result = algo({ tree: read(treeOf(...files)) });
			expect(result).toMatchObject({
				kind: "needsPerson",
				summary: expect.stringContaining("120 files of 121 source files"),
			});
		});
	});

	it("numbered files that are not code are not problems", () => {
		const notes = treeOf(
			"01-intro.md",
			"02-setup.txt",
			"03-usage.md",
			"04-faq.md",
			"05-end.md",
		);
		expect(algo({ tree: read(notes) }).kind).toBe("met");
	});

	it("an ordinary project is met, with the three things looked at", () => {
		const result = algo({
			readme: readmeOf("# Snake\n\nA game."),
			tree: read(treeOf("index.html", "main.js")),
		});
		expect(result.kind).toBe("met");
		expect(evidenceValue(result, "Repository name")).toBe("r");
		expect(evidenceValue(result, "README title")).toBe("Snake");
	});

	it("says so when nothing but the address could be looked at", () => {
		expect(
			algo({
				repo: failed({ reason: "timeout" }),
				readme: failed({ reason: "timeout" }),
				tree: failed({ reason: "timeout" }),
			}),
		).toMatchObject({
			kind: "met",
			summary: expect.stringContaining("only its address was looked at"),
		});
	});
});

describe("PLAY-NO-BUILD", () => {
	const build = (link: string, more: Partial<Facts> = {}) =>
		run("PLAY-NO-BUILD", link, more);

	it("the repository as the Playable URL fails without a question", () => {
		expect(build("https://github.com/o/r")).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("build it from source"),
		});
	});

	it("a release with no built file fails without a question", () => {
		expect(
			build(
				"https://github.com/o/r/releases/latest",
				release(["app-src.zip"], ["app.sha256"]),
			),
		).toMatchObject({
			kind: "notMet",
			summary: expect.stringContaining("The release v1.0 has no built file"),
		});
	});

	it("a release with a built file asks the question and names the file", () => {
		const result = asked(
			"PLAY-NO-BUILD",
			build("https://github.com/o/r/releases/latest", release(["app.exe"])),
		);
		expect(
			evidenceValue(result, "Any release, package or hosted version found"),
		).toBe("the link is a GitHub release; built release files: app.exe");
	});

	it("a release whose files were not read still asks", () => {
		asked(
			"PLAY-NO-BUILD",
			build("https://github.com/o/r/releases/latest", {
				releases: failed({ reason: "timeout" }),
			}),
		);
	});

	it("a hosted link asks, with the README's run and build commands", () => {
		const result = asked(
			"PLAY-NO-BUILD",
			build(hosted, {
				readme: readmeOf(
					"# App\n\n```bash\ncargo build --release\nnpm start\nmake\n```\n",
				),
			}),
		);
		expect(evidenceValue(result, "The README's run path")).toBe(
			"run: npm start; build: cargo build --release; make",
		);
		expect(
			evidenceValue(result, "Any release, package or hosted version found"),
		).toBe("the link is a hosted site or app");
	});

	// A Fabric mod's README that only builds it (found on a real one): the wrapper is a build, never the run path.
	it("lists the Gradle and Maven wrapper builds as builds, not as the run path", () => {
		const result = asked(
			"PLAY-NO-BUILD",
			build(hosted, {
				readme: readmeOf(
					"# Mod\n\n```powershell\n.\\gradlew build\n```\n\n```sh\nsh ./gradlew build\n./mvnw package\n```\n",
				),
			}),
		);
		expect(evidenceValue(result, "The README's run path")).toBe(
			"build: .\\gradlew build; sh ./gradlew build; ./mvnw package",
		);
	});

	it("says when the README has no run command, or has no README", () => {
		expect(
			evidenceValue(
				asked(
					"PLAY-NO-BUILD",
					build(hosted, { readme: readmeOf("# App\n\nHi.") }),
				),
				"The README's run path",
			),
		).toBe("no run or build command found in the README");
		expect(
			evidenceValue(
				asked(
					"PLAY-NO-BUILD",
					build(hosted, { readme: failed({ reason: "not-found" }) }),
				),
				"The README's run path",
			),
		).toBe("the repository has no README");
	});

	it("no web link steps aside", () => {
		expect(build("").kind).toBe("notApplicable");
	});
});

describe("PLAY-NO-TECH", () => {
	const tech = (link: string, more: Partial<Facts> = {}) =>
		run("PLAY-NO-TECH", link, more);

	it("asks with the form of the link, the command count and what the README asks for", () => {
		const result = asked(
			"PLAY-NO-TECH",
			tech(hosted, {
				readme: readmeOf(
					"# App\n\n```sh\nnpm install\nnpm start\n```\n\nPut your API key in `.env` and sign up first. Needs Docker.\n",
				),
			}),
		);
		expect(evidenceValue(result, "Form of the link")).toBe(
			"a hosted site or app: opens from a link",
		);
		expect(evidenceValue(result, "Quick-start command count")).toBe(
			"2 commands (npm install; npm start)",
		);
		expect(evidenceValue(result, "Accounts, keys and services mentioned")).toBe(
			"accounts: sign up; keys: api key, .env; services: docker (the README says it is required)",
		);
	});

	it("says a key is optional, and a service in a list of what the project handles is not its own need", () => {
		const result = asked(
			"PLAY-NO-TECH",
			tech(hosted, {
				readme: readmeOf(
					"# Checker\n\nIt works out what kind of project it is (a web app, a game, a Docker image).\n\nAn optional GitHub token raises the request limit.\n",
				),
			}),
		);
		expect(evidenceValue(result, "Accounts, keys and services mentioned")).toBe(
			"keys: token (optional, or not needed); services: docker (in a list of what the project handles)",
		);
	});

	it.each([
		["https://github.com/o/r/releases/latest", "needs a download"],
		["https://www.npmjs.com/package/hiper", "needs a terminal to install"],
		[
			"https://apps.apple.com/us/app/name/id123456789",
			"opens from a store page",
		],
	])("%s: %s", (link, words) => {
		const result = asked(
			"PLAY-NO-TECH",
			tech(link, { readme: readmeOf("# x") }),
		);
		expect(evidenceValue(result, "Form of the link")).toContain(words);
	});

	it("a README that asks for nothing says so", () => {
		const result = asked(
			"PLAY-NO-TECH",
			tech(hosted, { readme: readmeOf("# x\n\nOpen it.") }),
		);
		expect(evidenceValue(result, "Quick-start command count")).toBe(
			"none found in the README",
		);
		expect(evidenceValue(result, "Accounts, keys and services mentioned")).toBe(
			"none mentioned",
		);
	});

	it("a missing or unreadable README is said in the evidence, and the question is still asked", () => {
		const gone = asked(
			"PLAY-NO-TECH",
			tech(hosted, { readme: failed({ reason: "not-found" }) }),
		);
		expect(evidenceValue(gone, "Accounts, keys and services mentioned")).toBe(
			"the repository has no README",
		);
		const slow = asked(
			"PLAY-NO-TECH",
			tech(hosted, { readme: failed({ reason: "timeout" }) }),
		);
		expect(evidenceValue(slow, "Quick-start command count")).toContain(
			"could not be read",
		);
	});

	it("no web link steps aside", () => {
		expect(tech("").kind).toBe("notApplicable");
	});
});

describe("PLAY-SETUP-TIME", () => {
	const setup = (link: string, more: Partial<Facts> = {}) =>
		run("PLAY-SETUP-TIME", link, more);

	it("asks with the quick start, the accounts and keys, and the sizes of the built release files", () => {
		const result = asked(
			"PLAY-SETUP-TIME",
			setup("https://github.com/o/r/releases/latest", {
				readme: readmeOf(
					"# App\n\n```sh\npip install -r requirements.txt\npython app.py\n```\n\nCreate an account and an API token.\n",
				),
				...release(
					["app.exe", 45_300_000],
					["app-src.zip", 900],
					["app.dmg", 51_000],
				),
			}),
		);
		expect(evidenceValue(result, "Quick start")).toBe(
			"pip install -r requirements.txt; python app.py",
		);
		expect(evidenceValue(result, "Accounts")).toBe("account");
		expect(evidenceValue(result, "Keys")).toBe("token");
		expect(evidenceValue(result, "File sizes")).toBe(
			"app.exe 45.3 MB; app.dmg 51 kB",
		);
	});

	it("says so when there are no release files, or they were not read, or could not be read", () => {
		const none = asked(
			"PLAY-SETUP-TIME",
			setup(hosted, { readme: readmeOf("# x"), ...release(["app.sha256"]) }),
		);
		expect(evidenceValue(none, "File sizes")).toBe("no built release file");
		const unread = asked(
			"PLAY-SETUP-TIME",
			setup(hosted, { readme: readmeOf("# x") }),
		);
		expect(evidenceValue(unread, "File sizes")).toBe(
			"release files were not read",
		);
		const failedRead = asked(
			"PLAY-SETUP-TIME",
			setup(hosted, {
				readme: readmeOf("# x"),
				releases: failed({ reason: "timeout" }),
			}),
		);
		expect(evidenceValue(failedRead, "File sizes")).toContain(
			"could not be read",
		);
	});

	it("is asked even with no link: the time is about the project, not the link", () => {
		asked("PLAY-SETUP-TIME", setup("", { readme: readmeOf("# x") }));
	});
});

describe("PLAY-WORKS", () => {
	const works = (link: string, more: Partial<Facts> = {}) =>
		run("PLAY-WORKS", link, more);

	it("asks with the link, how it answered and the README's feature list", () => {
		const result = asked(
			"PLAY-WORKS",
			works(hosted, {
				playable: read(probeOf({ timing: secondsTo(1.5) })),
				readme: readmeOf(
					"# App\n\n## Features\n\n- Draw shapes\n- Save drawings\n",
				),
			}),
		);
		expect(result.evidence[0]).toMatchObject({ value: hosted, url: hosted });
		expect(evidenceValue(result, "The reachability result")).toBe(
			"status 200, first byte after 1.5 seconds",
		);
		expect(evidenceValue(result, "The README feature list")).toBe(
			"Draw shapes; Save drawings",
		);
	});

	it("says when a bot-protection page answered instead of the site", () => {
		const result = asked(
			"PLAY-WORKS",
			works(hosted, {
				playable: read(
					probeOf({ status: 403, headers: { "cf-mitigated": "challenge" } }),
				),
				readme: readmeOf("# x"),
			}),
		);
		expect(evidenceValue(result, "The reachability result")).toBe(
			"status 403: a bot-protection page answered (Cloudflare (cf-mitigated: challenge)), so shipshape could not see the site itself",
		);
	});

	it("falls back to how the README opens when it lists no features", () => {
		const result = asked(
			"PLAY-WORKS",
			works(hosted, {
				playable: read(probeOf()),
				readme: readmeOf(
					"# App\n\nA tool that tracks your reading across sites.",
				),
			}),
		);
		expect(evidenceValue(result, "The README feature list")).toBe(
			"no feature list; the README opens with: A tool that tracks your reading across sites.",
		);
	});

	it.each([
		[
			failed({ reason: "network", detail: "ENOTFOUND" }),
			"could not be reached (the request failed (ENOTFOUND))",
		],
		[
			read({
				readable: false as const,
				why: { reason: "browser-cors" as const },
			}),
			"this browser could not read",
		],
		[undefined, "not read"],
	])(
		"says how the probe went when it did not read a page: %#",
		(playable, words) => {
			const result = asked(
				"PLAY-WORKS",
				works(hosted, { playable, readme: readmeOf("# x") }),
			);
			expect(evidenceValue(result, "The reachability result")).toContain(words);
		},
	);

	it("a README that is missing is said in the evidence", () => {
		const result = asked(
			"PLAY-WORKS",
			works(hosted, {
				playable: read(probeOf()),
				readme: failed({ reason: "not-found" }),
			}),
		);
		expect(evidenceValue(result, "The README feature list")).toBe(
			"the repository has no README",
		);
	});

	it("no web link steps aside", () => {
		expect(works("").kind).toBe("notApplicable");
	});
});
