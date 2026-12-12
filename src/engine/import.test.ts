import { describe, expect, it } from "vitest";
import { detectDelimiter, headerKey, importRows } from "./import.ts";

// Synthetic files: the repositories, people and addresses in them are made up for the tests.

function imported(text: string) {
	const result = importRows(text);
	if (!result.ok) throw new Error(`expected rows, got: ${result.message}`);
	return result.value;
}

describe("headerKey", () => {
	it.each([
		["Code URL", "codeurl"],
		["code_url", "codeurl"],
		["CODE-URL", "codeurl"],
		["  Playable   URL ", "playableurl"],
		["Previous Submission Date", "previoussubmissiondate"],
		["", ""],
	])("%j is %j", (name, key) => {
		expect(headerKey(name)).toBe(key);
	});
});

describe("detectDelimiter", () => {
	it.each([
		["code url,playable url,description\nx,y,z", ","],
		["code url\tplayable url\tdescription\nx\ty\tz", "\t"],
		["code url;playable url;description\nx;y;z", ";"],
		["code url\nhttps://github.com/a/b", ","],
		['"code, url";playable url;description', ";"],
		["a,b\tc,d,e\tf", ","],
		["", ","],
	])("%j uses %j", (text, delimiter) => {
		expect(detectDelimiter(text)).toBe(delimiter);
	});

	it("looks at the header line only", () => {
		expect(detectDelimiter("code url;playable url\na,b,c,d,e,f,g")).toBe(";");
	});
});

describe("importRows: the columns it reads", () => {
	const text = [
		"Code URL,Playable URL,Screenshot,Description,Type,Previous submission date",
		'https://github.com/a/one,https://one.example.test/,https://one.example.test/s.png,"A game, with a comma",game-web,2026-11-02',
		"https://github.com/a/two,,,,,",
	].join("\n");

	it("reads every field of a row, and leaves out what is not given", () => {
		expect(imported(text).rows).toEqual([
			{
				row: 1,
				submission: {
					codeUrl: "https://github.com/a/one",
					playableUrl: "https://one.example.test/",
					screenshotUrl: "https://one.example.test/s.png",
					description: "A game, with a comma",
					types: ["game-web"],
					previousSubmissionDate: "2026-11-02",
				},
			},
			{
				row: 2,
				submission: { codeUrl: "https://github.com/a/two", playableUrl: "" },
			},
		]);
	});

	it.each([
		["code_url", "playable-url", "SCREENSHOT URL", "desc", "Project Type"],
		["Repository", "Demo", "screenshot link", "project description", "types"],
		["GitHub URL", "Live URL", "Screenshot", "Description", "Type"],
	])(
		"matches %j and the others without regard to case, spaces or punctuation",
		(...names) => {
			const [code, play, shot, desc, type] = names;
			const value = imported(
				`${code},${play},${shot},${desc},${type}\nhttps://github.com/a/b,https://p.test/,https://p.test/s.png,Text,cli`,
			);
			expect(value.ignoredColumns).toBe(0);
			expect(value.rows[0]?.submission).toEqual({
				codeUrl: "https://github.com/a/b",
				playableUrl: "https://p.test/",
				screenshotUrl: "https://p.test/s.png",
				description: "Text",
				types: ["cli"],
			});
		},
	);

	it("reads only the first column of a field, and drops a second one", () => {
		const value = imported(
			"Code URL,Repository,Playable URL\nhttps://github.com/a/first,https://github.com/a/second,https://p.test/",
		);
		expect(value.ignoredColumns).toBe(1);
		expect(value.rows[0]?.submission.codeUrl).toBe(
			"https://github.com/a/first",
		);
	});

	it("trims what is in a cell", () => {
		const value = imported(
			"Code URL, Description\n  https://github.com/a/b  ,  some text  ",
		);
		expect(value.rows[0]?.submission).toEqual({
			codeUrl: "https://github.com/a/b",
			playableUrl: "",
			description: "some text",
		});
	});

	it("reads a column of only a Code URL", () => {
		const value = imported(
			"Code URL\nhttps://github.com/a/b\nhttps://github.com/a/c",
		);
		expect(value.rows.map((r) => r.submission.codeUrl)).toEqual([
			"https://github.com/a/b",
			"https://github.com/a/c",
		]);
	});
});

describe("importRows: a person's details are never kept", () => {
	const personal = [
		"Full Name,Email,Code URL,Home Address,Playable URL,Birthday,Phone,Description",
		"Alice Example,alice@example.test,https://github.com/a/one,1 Example Street,https://one.example.test/,2008-05-17,+1 555 0100,A tool for tests",
		'"Bob, the Tester",bob@example.test,https://github.com/a/two,"2 Example Road\nSecond line",,2007-01-02,+1 555 0101,Another tool',
	].join("\n");

	it("drops every column it does not read, and says how many", () => {
		expect(imported(personal).ignoredColumns).toBe(5);
	});

	it("holds none of the values anywhere in what it returns", () => {
		const text = JSON.stringify(imported(personal));
		for (const secret of [
			"Alice",
			"Bob",
			"alice@example.test",
			"bob@example.test",
			"Example Street",
			"Example Road",
			"2008-05-17",
			"2007-01-02",
			"555 0100",
			"555 0101",
		]) {
			expect(text, secret).not.toContain(secret);
		}
	});

	it("holds none of the column names either", () => {
		const text = JSON.stringify(imported(personal));
		for (const name of [
			"Full Name",
			"Email",
			"Home Address",
			"Birthday",
			"Phone",
		]) {
			expect(text, name).not.toContain(name);
		}
	});

	it("gives a submission only the fields a submission has", () => {
		for (const { submission } of imported(personal).rows) {
			expect(Object.keys(submission).sort()).toEqual(
				["codeUrl", "description", "playableUrl"].filter(
					(key) => key in submission,
				),
			);
		}
	});

	it("does not say a column's name when it cannot read the file", () => {
		const result = importRows(
			"Full Name,Email\nAlice Example,alice@example.test",
		);
		expect(result.ok).toBe(false);
		const message = result.ok ? "" : result.message;
		expect(message).not.toMatch(/Full Name|Email|Alice|alice@/);
	});
});

describe("importRows: the forms of a file", () => {
	const rows = [
		{ code: "https://github.com/a/one", note: "first" },
		{ code: "https://github.com/a/two", note: "second" },
	];

	it.each([
		["commas", ","],
		["tabs", "\t"],
		["semicolons", ";"],
	])("reads a file with %s", (_name, delimiter) => {
		const text = [
			["Code URL", "Description"].join(delimiter),
			...rows.map((r) => [r.code, r.note].join(delimiter)),
		].join("\n");
		const value = imported(text);
		expect(value.delimiter).toBe(delimiter);
		expect(value.rows.map((r) => r.submission.description)).toEqual([
			"first",
			"second",
		]);
	});

	it("reads a byte-order mark away", () => {
		const value = imported(
			"﻿Code URL,Description\nhttps://github.com/a/one,text",
		);
		expect(value.rows).toHaveLength(1);
		expect(value.rows[0]?.submission.codeUrl).toBe("https://github.com/a/one");
	});

	it("reads Windows line endings", () => {
		const value = imported(
			"Code URL,Description\r\nhttps://github.com/a/one,one\r\nhttps://github.com/a/two,two\r\n",
		);
		expect(value.rows.map((r) => r.submission.description)).toEqual([
			"one",
			"two",
		]);
	});

	it("reads quoted cells with commas, doubled quotes and line breaks", () => {
		const value = imported(
			'Code URL,Description\nhttps://github.com/a/one,"He said ""hi"", then\nleft"',
		);
		expect(value.rows[0]?.submission.description).toBe(
			'He said "hi", then\nleft',
		);
	});

	it("reads rows pasted from a spreadsheet, which are tab separated", () => {
		const value = imported(
			"Code URL\tPlayable URL\nhttps://github.com/a/one\thttps://p.test/",
		);
		expect(value.rows[0]?.submission.playableUrl).toBe("https://p.test/");
	});

	it("fills a row that is shorter than the header with nothing", () => {
		const value = imported(
			"Code URL,Playable URL,Description\nhttps://github.com/a/one",
		);
		expect(value.rows[0]?.submission).toEqual({
			codeUrl: "https://github.com/a/one",
			playableUrl: "",
		});
	});

	it("skips blank rows and numbers the rest from 1", () => {
		const value = imported(
			"Code URL,Description\n\nhttps://github.com/a/one,one\n,\n   ,  \nhttps://github.com/a/two,two\n",
		);
		expect(value.rows.map((r) => [r.row, r.submission.description])).toEqual([
			[1, "one"],
			[2, "two"],
		]);
		expect(value.problems).toEqual([]);
	});

	it("reads a file that has only a header as no rows", () => {
		expect(imported("Code URL,Playable URL")).toMatchObject({
			rows: [],
			problems: [],
		});
	});
});

describe("importRows: types", () => {
	it.each([
		["cli", ["cli"]],
		["cli, library", ["cli", "library"]],
		["cli;library", ["cli", "library"]],
		["cli library", ["cli", "library"]],
		["cli|library|cli", ["cli", "library"]],
		["", undefined],
	])("%j", (cell, types) => {
		// Tab separated, so that a comma or a semicolon in the cell is part of the cell.
		const value = imported(`Code URL\tType\nhttps://github.com/a/b\t${cell}`);
		expect(value.rows[0]?.submission.types).toEqual(types);
	});
});

describe("importRows: rows that cannot be used", () => {
	const value = imported(
		[
			"Code URL,Type,Previous submission date",
			"https://github.com/a/one,cli,2026-11-02",
			",cli,",
			"https://github.com/a/three,spaceship,",
			"https://github.com/a/four,,yesterday",
			"https://github.com/a/five,,2026-02-30",
			"https://github.com/a/six,library,",
		].join("\n"),
	);

	it("leaves them out and keeps the others with their own numbers", () => {
		expect(value.rows.map((r) => [r.row, r.submission.codeUrl])).toEqual([
			[1, "https://github.com/a/one"],
			[6, "https://github.com/a/six"],
		]);
	});

	it("says what is wrong with each, with its number", () => {
		expect(value.problems).toEqual([
			{ row: 2, message: "Row 2 has no Code URL." },
			{ row: 3, message: "Row 3 'spaceship' is not a project type." },
			{
				row: 4,
				message:
					"Row 4 has a previous submission date that is not written year-month-day ('yesterday').",
			},
			{
				row: 5,
				message:
					"Row 5 has a previous submission date that is not written year-month-day ('2026-02-30').",
			},
		]);
	});

	it("does not repeat a long cell in the message", () => {
		const long = imported(
			`Code URL,Previous submission date\nhttps://github.com/a/b,${"x".repeat(60)}`,
		);
		expect(long.problems[0]?.message).toContain("too long to show");
		expect(long.problems[0]?.message).not.toContain("xxxxx");
	});
});

describe("importRows: files that cannot be read", () => {
	it.each([[""], ["   \n  "], ["﻿"]])(
		"says an empty file is empty: %j",
		(text) => {
			expect(importRows(text)).toEqual({
				ok: false,
				message: "The file is empty.",
			});
		},
	);

	it("asks for a Code URL column when there is none, and says what else is read", () => {
		const result = importRows("Playable URL,Description\nhttps://p.test/,text");
		expect(result.ok).toBe(false);
		const message = result.ok ? "" : result.message;
		expect(message).toContain(
			'Name the column that holds the repository link "Code URL"',
		);
		expect(message).toContain("every other column is dropped");
	});

	it("does not take a Code URL column for a row of data", () => {
		const result = importRows(
			"https://github.com/a/one,text\nhttps://github.com/a/two,more",
		);
		expect(result.ok).toBe(false);
	});
});
