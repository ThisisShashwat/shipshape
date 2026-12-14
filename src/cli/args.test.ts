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

	it("takes the report to compare with", () => {
		expect(
			ok(["check", "https://github.com/a/b", "--compare", "before.json"]),
		).toMatchObject({ comparePath: "before.json" });
		expect(ok(["check", "https://github.com/a/b"])).not.toHaveProperty(
			"comparePath",
		);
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
		).toMatch(/Choose one of --json, --md, --comment and --fix-readme/);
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

describe("parseCommandLine: --program", () => {
	it("takes the id of a program on check, in any case", () => {
		expect(
			ok(["check", "https://github.com/a/b", "--program", "Macondo"]),
		).toEqual({
			command: "check",
			codeUrl: "https://github.com/a/b",
			playableUrl: "",
			program: "macondo",
			format: "text",
			noColor: false,
		});
	});

	it("takes it on batch too", () => {
		expect(ok(["batch", "rows.csv", "--program", "spud"])).toMatchObject({
			command: "batch",
			file: "rows.csv",
			program: "spud",
		});
	});

	it("leaves it out when it is not given", () => {
		expect(ok(["check", "https://github.com/a/b"])).not.toHaveProperty(
			"program",
		);
		expect(ok(["batch", "rows.csv"])).not.toHaveProperty("program");
	});

	it("names a program that does not exist, and the ones that do", () => {
		const text = message([
			"check",
			"https://github.com/a/b",
			"--program",
			"nope",
		]);
		expect(text).toMatch(/'nope' is not a program shipshape has rules for/);
		expect(text).toContain("macondo");
		expect(text).toContain("horizons");
		expect(text).toContain("shipshape programs");
		expect(message(["batch", "rows.csv", "--program", "nope"])).toMatch(
			/'nope' is not a program/,
		);
	});

	it("is an option of check and batch, not of rules or programs", () => {
		expect(message(["rules", "--program", "macondo"])).toMatch(
			/--program is an option of the check and batch commands/,
		);
		expect(message(["programs", "--program", "macondo"])).toMatch(
			/--program is an option of the check and batch commands/,
		);
	});
});

describe("parseCommandLine: programs", () => {
	it("lists readably, or as JSON", () => {
		expect(ok(["programs"])).toEqual({
			command: "programs",
			format: "text",
			noColor: false,
		});
		expect(ok(["programs", "--json", "--no-color"])).toEqual({
			command: "programs",
			format: "json",
			noColor: true,
		});
	});

	it("refuses an argument and an option of check", () => {
		expect(message(["programs", "extra"])).toMatch(/takes no argument/);
		expect(message(["programs", "--playable", "x"])).toMatch(
			/--playable is an option of the check command/,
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
			/--md is an option of the check and batch commands/,
		);
		expect(message(["rules", "--out", "x"])).toMatch(
			/--out is an option of the batch command/,
		);
		expect(message(["rules", "extra"])).toMatch(/takes no argument/);
	});
});

describe("parseCommandLine: batch", () => {
	it("takes the file and nothing else, and writes the reports as Markdown if it writes any", () => {
		expect(ok(["batch", "rows.csv"])).toEqual({
			command: "batch",
			file: "rows.csv",
			resume: false,
			format: "md",
			noColor: false,
		});
	});

	it("takes the folder to write to, the answers, the form of the reports and --no-color", () => {
		expect(
			ok([
				"batch",
				"rows.csv",
				"--out",
				"results",
				"--json",
				"--answers",
				"answers.json",
				"--no-color",
			]),
		).toEqual({
			command: "batch",
			file: "rows.csv",
			out: "results",
			resume: false,
			format: "json",
			answersPath: "answers.json",
			noColor: true,
		});
	});

	it("takes --resume with the folder of the earlier run", () => {
		expect(
			ok(["batch", "rows.csv", "--out", "results", "--resume"]),
		).toMatchObject({
			out: "results",
			resume: true,
		});
	});

	it("asks for the file when it is missing, and says how many it got when there are two", () => {
		expect(message(["batch"])).toMatch(/needs the CSV file/);
		expect(message(["batch", "a.csv", "b.csv"])).toMatch(
			/takes one file, and got 2/,
		);
	});

	it("says --resume and the forms of the report need --out", () => {
		expect(message(["batch", "rows.csv", "--resume"])).toMatch(
			/--resume continues the results in the --out folder.*needs --out/,
		);
		expect(message(["batch", "rows.csv", "--json"])).toMatch(
			/--json and --md choose the form of the report written for each row, so they need --out/,
		);
		expect(message(["batch", "rows.csv", "--md"])).toMatch(/need --out/);
	});

	it("says choose one when both forms are asked for", () => {
		expect(
			message(["batch", "rows.csv", "--out", "r", "--json", "--md"]),
		).toMatch(/Choose one of --json and --md/);
	});

	it.each([
		["--playable", "x"],
		["--screenshot", "x"],
		["--description", "x"],
		["--type", "cli"],
		["--previous", "2026-11-02"],
		["--comment"],
	])("refuses %s, which is an option of the check command", (...flag) => {
		expect(message(["batch", "rows.csv", ...flag])).toMatch(
			/is an option of the check command\./,
		);
	});

	it("refuses --out and --resume on check", () => {
		expect(message(["check", "u", "--out", "r"])).toMatch(
			/--out is an option of the batch command/,
		);
		expect(message(["check", "u", "--resume"])).toMatch(
			/--resume is an option of the batch command/,
		);
	});

	it("shows the help for batch too", () => {
		expect(ok(["batch", "--help"])).toEqual({ command: "help" });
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
		expect(message(["ship", "rows.csv"])).toMatch(
			/'ship' is not a command. The commands are check, batch, rules, programs and action/,
		);
	});
});
