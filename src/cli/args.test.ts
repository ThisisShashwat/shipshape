import { describe, expect, it } from "vitest";
import { parseCommandLine } from "./args.ts";

function ok(argv: string[]) {
	const parsed = parseCommandLine(argv);
	if (!parsed.ok) throw new Error(`expected a command, got: ${parsed.message}`);
	return parsed.command;
}

function message(argv: string[]) {
	const parsed = parseCommandLine(argv);
	if (parsed.ok)
		throw new Error(`expected a message, got ${parsed.command.command}`);
	return parsed.message;
}

describe("parseCommandLine: check", () => {
	it("takes the Code URL and nothing else", () => {
		expect(ok(["check", "https://github.com/a/b"])).toEqual({
			command: "check",
			codeUrl: "https://github.com/a/b",
			playableUrl: "",
			format: "text",
			noColor: false,
		});
	});

	it("takes every option of the architecture page", () => {
		expect(
			ok([
				"check",
				"https://github.com/a/b",
				"--playable",
				"https://a.example.test/",
				"--screenshot",
				"https://a.example.test/s.png",
				"--description",
				"A small tool for tests.",
				"--type",
				"cli,library",
				"--previous",
				"2026-11-02",
				"--answers",
				"answers.json",
				"--md",
				"--no-color",
			]),
		).toEqual({
			command: "check",
			codeUrl: "https://github.com/a/b",
			playableUrl: "https://a.example.test/",
			screenshotUrl: "https://a.example.test/s.png",
			description: "A small tool for tests.",
			types: ["cli", "library"],
			previousSubmissionDate: "2026-11-02",
			answersPath: "answers.json",
			format: "md",
			noColor: true,
		});
	});

	it("takes options before the Code URL too", () => {
		const command = ok([
			"check",
			"--playable",
			"https://p.test/",
			"https://github.com/a/b",
		]);
		expect(command).toMatchObject({
			codeUrl: "https://github.com/a/b",
			playableUrl: "https://p.test/",
		});
	});

	it.each([
		[["--json"], "json"],
		[["--md"], "md"],
		[["--comment"], "comment"],
		[[], "text"],
	])("%j chooses the %s output", (flags, format) => {
		expect(ok(["check", "https://github.com/a/b", ...flags])).toMatchObject({
			format,
		});
	});

	it("says choose one when several outputs are asked for", () => {
		expect(
			message(["check", "https://github.com/a/b", "--json", "--md"]),
		).toMatch(/Choose one of --json, --md and --comment/);
	});

	it("gathers a repeated --type and one with commas, without repeats", () => {
		expect(
			ok([
				"check",
				"u",
				"--type",
				"cli",
				"--type",
				"library,cli",
				"--type",
				" bot ",
			]),
		).toMatchObject({ types: ["cli", "library", "bot"] });
	});

	it("names a project type that does not exist, and the ones that do", () => {
		const text = message(["check", "u", "--type", "web-app,spaceship"]);
		expect(text).toContain("'spaceship' is not a project type");
		expect(text).toContain("web-app, game-web");
	});

	it("leaves types out when --type is empty, so the types are detected", () => {
		expect(ok(["check", "u", "--type", ""])).not.toHaveProperty("types");
	});

	it.each(["2026-11-02", "2024-02-29", "1999-12-31"])(
		"accepts the date %s",
		(date) => {
			expect(ok(["check", "u", "--previous", date])).toMatchObject({
				previousSubmissionDate: date,
			});
		},
	);

	it.each([
		"yesterday",
		"2026-13-01",
		"2026-02-30",
		"2025-02-29",
		"26-11-02",
		"2026-11-2",
		"",
	])("explains that %j is not a date", (date) => {
		expect(message(["check", "u", "--previous", date])).toMatch(
			/--previous takes a date written year-month-day/,
		);
	});

	it("asks for the Code URL when it is missing", () => {
		expect(message(["check"])).toMatch(/needs the Code URL/);
		expect(message(["check", "--json"])).toMatch(/needs the Code URL/);
	});

	it("says how many it got when there are two Code URLs", () => {
		expect(message(["check", "https://a.test/x", "https://a.test/y"])).toMatch(
			/takes one Code URL, and got 2/,
		);
	});
});

describe("parseCommandLine: rules", () => {
	it("lists readably, or as JSON", () => {
		expect(ok(["rules"])).toEqual({
			command: "rules",
			format: "text",
			noColor: false,
		});
		expect(ok(["rules", "--json", "--no-color"])).toEqual({
			command: "rules",
			format: "json",
			noColor: true,
		});
	});

	it("refuses an option of check and an argument", () => {
		expect(message(["rules", "--playable", "x"])).toMatch(
			/--playable is an option of the check command/,
		);
		expect(message(["rules", "--md"])).toMatch(
			/--md is an option of the check command/,
		);
		expect(message(["rules", "extra"])).toMatch(/takes no argument/);
	});
});

describe("parseCommandLine: help, version and mistakes", () => {
	it.each([
		["--help"],
		["-h"],
		["check", "--help"],
		["rules", "-h"],
		["--help", "nonsense"],
	])("%j shows the help", (...argv) => {
		expect(ok(argv.flat())).toEqual({ command: "help" });
	});

	it.each([["--version"], ["-v"]])("%j shows the version", (...argv) => {
		expect(ok(argv.flat())).toEqual({ command: "version" });
	});

	it("names an option that does not exist", () => {
		expect(message(["check", "u", "--colour"])).toMatch(
			/Unknown option '--colour'/,
		);
	});

	it("says an option needs a value", () => {
		expect(message(["check", "u", "--playable"])).toMatch(/--playable/);
	});

	it("says what to do when there is no command, and names a command that does not exist", () => {
		expect(message([])).toMatch(/Say what to do/);
		expect(message(["batch", "rows.csv"])).toMatch(
			/'batch' is not a command. The commands are check and rules/,
		);
	});
});
