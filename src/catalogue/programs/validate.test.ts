// The validator of program packs: the built-in packs pass it unchanged, and each way a pack can be
// wrong gets a message that says where. The pack in `valid` is synthetic.
import { describe, expect, it } from "vitest";
import { programStatuses } from "../../model/program.ts";
import { programs } from "./index.ts";
import { packLimits, parsePack, validatePack } from "./validate.ts";

const valid = {
	id: "mini",
	name: "Mini",
	page: "https://example.org/mini",
	readOn: "2026-12-13",
	rules: [
		{
			id: "PROG-MINI-1",
			title: "A .gitignore file",
			level: "recommended",
			appliesTo: "software",
			predicate: { kind: "filesPresent", globs: [".gitignore"] },
			fix: "Add a .gitignore file that leaves out node_modules and .env.",
			says: "A .gitignore that excludes node_modules.",
		},
	],
};

/** The valid pack with one thing changed: `change` gets a copy to edit. */
function changed(change: (pack: typeof valid) => void) {
	const copy = structuredClone(valid);
	change(copy);
	return copy;
}

/** The rule of the valid pack, with a change. */
const withRule = (change: (rule: Record<string, unknown>) => void) =>
	changed((pack) =>
		change(pack.rules[0] as unknown as Record<string, unknown>),
	);

function errorsOf(value: unknown): readonly string[] {
	const result = validatePack(value);
	if (result.ok) throw new Error("the pack was accepted");
	return result.errors;
}

describe("the built-in packs", () => {
	it.each(programs.map((pack) => [pack.id, pack] as const))(
		"%s passes, and comes back unchanged (as an object and as the text of a file)",
		(_id, pack) => {
			const checked = validatePack(pack);
			expect(checked).toEqual({ ok: true, pack });
			expect(parsePack(JSON.stringify(pack, null, 2))).toEqual({
				ok: true,
				pack,
			});
		},
	);
});

describe("a valid pack", () => {
	it("is accepted", () => {
		expect(validatePack(valid)).toEqual({ ok: true, pack: valid });
	});

	it("keeps a condition and a rule's own page", () => {
		const pack = withRule((rule) => {
			rule.condition = {
				predicate: { kind: "filesPresent", globs: ["*.kicad_pcb"] },
				describes: "a KiCad PCB project",
			};
			rule.page = "https://example.org/other";
		});
		const result = validatePack(pack);
		expect(result).toEqual({ ok: true, pack });
	});

	it("keeps a candidate: another test that may be the thing, and the question it asks", () => {
		const pack = withRule((rule) => {
			rule.candidate = {
				predicate: { kind: "filesPresent", globs: ["*.csv"] },
				asks: "Is the list of parts in a CSV file under another name?",
			};
		});
		expect(validatePack(pack)).toEqual({ ok: true, pack });
	});

	it("accepts a list of project types as the audience", () => {
		const pack = withRule((rule) => {
			rule.appliesTo = ["hardware", "web-app"];
		});
		expect(validatePack(pack).ok).toBe(true);
	});

	it("refuses a field it does not know, so a misspelt one is not ignored", () => {
		expect(errorsOf({ ...valid, extra: 1 })).toEqual([
			"the pack: 'extra' is not a field here (the fields are id, name, page, readOn, status, statusObserved, endDate, rules)",
		]);
	});

	it("keeps an end date beside a status and the day it was read", () => {
		const pack = {
			...valid,
			status: "ongoing",
			statusObserved: "2026-12-16",
			endDate: "2026-12-30",
		};
		expect(validatePack(pack)).toEqual({ ok: true, pack });
		expect(parsePack(JSON.stringify(pack))).toEqual({ ok: true, pack });
	});

	it("has no end date unless the pack gives one", () => {
		const pack = { ...valid, status: "ongoing", statusObserved: "2026-12-16" };
		const result = validatePack(pack);
		expect(result.ok && "endDate" in result.pack).toBe(false);
	});

	it.each(programStatuses)(
		"keeps the status %s with the day it was read",
		(status) => {
			const pack = { ...valid, status, statusObserved: "2026-12-13" };
			expect(validatePack(pack)).toEqual({ ok: true, pack });
			expect(parsePack(JSON.stringify(pack))).toEqual({ ok: true, pack });
		},
	);

	it("has no status unless the pack gives one", () => {
		const result = validatePack(valid);
		expect(result.ok && "status" in result.pack).toBe(false);
		expect(result.ok && "statusObserved" in result.pack).toBe(false);
	});
});

describe("a pack that is wrong", () => {
	it.each([
		["not an object", "text", /is an object with an id/],
		["not an object (a list)", [], /is an object with an id/],
		[
			"an id with capitals",
			{ ...valid, id: "Mini" },
			/id must be lower case letters and digits only/,
		],
		[
			"an id with a dash",
			{ ...valid, id: "my-pack" },
			/id must be lower case letters and digits only/,
		],
		[
			"an id that is too long",
			{ ...valid, id: "a".repeat(packLimits.idLength + 1) },
			/id must be lower case/,
		],
		[
			"no name",
			{ ...valid, name: "  " },
			/name must be text of at most 80 characters, and not empty/,
		],
		[
			"a page that is not https",
			{ ...valid, page: "http://example.org" },
			/page must be an https address/,
		],
		[
			"a page that is not an address",
			{ ...valid, page: "example" },
			/page must be an https address/,
		],
		[
			"a day that does not exist",
			{ ...valid, readOn: "2026-02-30" },
			/readOn must be a date written year-month-day/,
		],
		[
			"a day written another way",
			{ ...valid, readOn: "13/12/2026" },
			/readOn must be a date/,
		],
		[
			"a status that is not one of the list's",
			{ ...valid, status: "finished", statusObserved: "2026-12-13" },
			/status must be one of upcoming, ongoing, ended, unlisted/,
		],
		[
			"a status with no day",
			{ ...valid, status: "ended" },
			/statusObserved must be a date written year-month-day/,
		],
		[
			"a day with no status",
			{ ...valid, statusObserved: "2026-12-13" },
			/status must be one of/,
		],
		[
			"a status day that does not exist",
			{ ...valid, status: "ended", statusObserved: "2026-02-30" },
			/statusObserved must be a date written year-month-day/,
		],
		[
			"an end date that is not a day",
			{
				...valid,
				status: "ongoing",
				statusObserved: "2026-12-16",
				endDate: "2026-02-30",
			},
			/endDate must be a date written year-month-day/,
		],
		[
			"an end date that is not text",
			{
				...valid,
				status: "ongoing",
				statusObserved: "2026-12-16",
				endDate: 20261230,
			},
			/endDate must be a date written year-month-day/,
		],
		[
			"an end date with no status",
			{ ...valid, endDate: "2026-12-30" },
			/endDate comes with a status and the day it was read/,
		],
		[
			"no rules",
			{ ...valid, rules: [] },
			/rules must be a list with at least one rule/,
		],
		[
			"rules that are not a list",
			{ ...valid, rules: {} },
			/rules must be a list/,
		],
	])("%s", (_name, value, message) => {
		expect(errorsOf(value).join("\n")).toMatch(message);
	});

	it("too many rules", () => {
		const rules = Array.from(
			{ length: packLimits.rules + 1 },
			() => valid.rules[0],
		);
		expect(errorsOf({ ...valid, rules }).join("\n")).toMatch(
			/has 41 rules, and at most 40 are allowed/,
		);
	});

	it.each([
		[
			"the wrong id",
			(r: Record<string, unknown>) => {
				r.id = "PROG-MINI-2";
			},
			/rule 1: its id must be PROG-MINI-1/,
		],
		[
			"the id of a universal rule",
			(r: Record<string, unknown>) => {
				r.id = "README-SETUP";
			},
			/its id must be PROG-MINI-1/,
		],
		[
			"an empty title",
			(r: Record<string, unknown>) => {
				r.title = "";
			},
			/rule 1 title must be/,
		],
		[
			"a level that is not one",
			(r: Record<string, unknown>) => {
				r.level = "optional";
			},
			/rule 1 level must be "required" or "recommended"/,
		],
		[
			"an audience that is not one",
			(r: Record<string, unknown>) => {
				r.appliesTo = "everyone";
			},
			/rule 1 appliesTo must be "all", "software", or a list of project types/,
		],
		[
			"an audience with an unknown type",
			(r: Record<string, unknown>) => {
				r.appliesTo = ["hardware", "toaster"];
			},
			/appliesTo must be/,
		],
		[
			"an empty audience list",
			(r: Record<string, unknown>) => {
				r.appliesTo = [];
			},
			/appliesTo must be/,
		],
		[
			"advice that is too short",
			(r: Record<string, unknown>) => {
				r.fix = "Add it.";
			},
			/rule 1 fix must be 20 to 400 characters \(it is 7\)/,
		],
		[
			"advice that is too long",
			(r: Record<string, unknown>) => {
				r.fix = "x".repeat(401);
			},
			/rule 1 fix must be 20 to 400 characters \(it is 401\)/,
		],
		[
			"no sentence of the page",
			(r: Record<string, unknown>) => {
				delete r.says;
			},
			/rule 1 says must be text/,
		],
		[
			"a sentence that is too short",
			(r: Record<string, unknown>) => {
				r.says = "Short";
			},
			/rule 1 says must be 10 to 300 characters/,
		],
		[
			"a page that is not https",
			(r: Record<string, unknown>) => {
				r.page = "ftp://x.org";
			},
			/rule 1 page must be an https address/,
		],
		[
			"a field it does not know (a misspelt condition)",
			(r: Record<string, unknown>) => {
				r.condtion = {};
			},
			/rule 1: 'condtion' is not a field here/,
		],
		[
			"a condition that is not an object",
			(r: Record<string, unknown>) => {
				r.condition = "yes";
			},
			/rule 1 condition must be an object/,
		],
		[
			"a condition with no sentence",
			(r: Record<string, unknown>) => {
				r.condition = { predicate: { kind: "topicsAtLeast", count: 1 } };
			},
			/rule 1 condition describes must be text/,
		],
		[
			"a candidate that is not an object",
			(r: Record<string, unknown>) => {
				r.candidate = "maybe";
			},
			/rule 1 candidate must be an object with a predicate and asks/,
		],
		[
			"a candidate with no question",
			(r: Record<string, unknown>) => {
				r.candidate = { predicate: { kind: "topicsAtLeast", count: 1 } };
			},
			/rule 1 candidate asks must be text/,
		],
		[
			"a candidate with a field it does not know (describes belongs to a condition)",
			(r: Record<string, unknown>) => {
				r.candidate = {
					predicate: { kind: "topicsAtLeast", count: 1 },
					asks: "Is it?",
					describes: "x",
				};
			},
			/rule 1 candidate: 'describes' is not a field here/,
		],
		[
			"a rule with nothing in it",
			(r: Record<string, unknown>) => {
				Object.keys(r).forEach((key) => {
					delete r[key];
				});
			},
			/rule 1: its id must be/,
		],
	])("a rule with %s", (_name, change, message) => {
		expect(errorsOf(withRule(change)).join("\n")).toMatch(message);
	});

	it.each([
		[
			"no kind",
			{},
			/rule 1 predicate kind is missing \(the kinds are languagesWithin/,
		],
		[
			"a kind nobody has",
			{ kind: "fileExists" },
			/'fileExists' is not a kind of test/,
		],
		[
			"a predicate that is not an object",
			"filesPresent",
			/rule 1 predicate must be an object with a kind/,
		],
		[
			"no globs",
			{ kind: "filesPresent" },
			/predicate globs must be a list with at least one item/,
		],
		[
			"empty globs",
			{ kind: "filesAbsent", globs: [] },
			/predicate globs must be a list/,
		],
		[
			"a blank glob",
			{ kind: "filesPresent", globs: [" "] },
			/globs must hold only text that is not empty/,
		],
		[
			"a glob that is not text",
			{ kind: "filesPresent", globs: [3] },
			/globs must hold only text/,
		],
		[
			"an extra field",
			{ kind: "filesPresent", globs: ["a"], glob: "b" },
			/'glob' is not a field here \(the fields are kind, globs\)/,
		],
		[
			"a package in capitals",
			{ kind: "dependenciesAbsent", names: ["React"] },
			/names: 'React' must be written in lower case/,
		],
		[
			"a word in capitals",
			{ kind: "readmeMentions", words: ["Horizons"] },
			/words: 'Horizons' must be written in lower case/,
		],
		[
			"a heading word in capitals",
			{ kind: "readmeSection", words: ["Steps"] },
			/must be written in lower case/,
		],
		[
			"a host with a path",
			{ kind: "hostIn", hosts: ["example.com/play"] },
			/is not a host/,
		],
		[
			"a host that is a bare name",
			{ kind: "hostNotIn", hosts: ["localhost"] },
			/is not a host/,
		],
		[
			"no share of the code",
			{ kind: "languagesWithin", allowed: ["HTML"] },
			/minShare must be a number over 0 up to 1/,
		],
		[
			"a share of nothing",
			{ kind: "languagesWithin", allowed: ["HTML"], minShare: 0 },
			/minShare must be a number over 0 up to 1/,
		],
		[
			"a share over a whole",
			{ kind: "languagesWithin", allowed: ["HTML"], minShare: 1.5 },
			/minShare must be/,
		],
		[
			"no languages",
			{ kind: "languagesWithin", minShare: 0.1 },
			/allowed must be a list/,
		],
		[
			"a size of nothing",
			{ kind: "sizeAtMostKb", kb: 0, among: ["*.js"] },
			/kb must be a number over 0/,
		],
		[
			"a size that is text",
			{ kind: "sizeAtMostKb", kb: "10", among: ["*.js"] },
			/kb must be a number/,
		],
		[
			"no files to add up",
			{ kind: "sizeAtMostKb", kb: 10 },
			/among must be a list/,
		],
		[
			"a count of nothing",
			{ kind: "topicsAtLeast", count: 0 },
			/count must be a whole number from 1 up to 1000/,
		],
		[
			"a count that is not whole",
			{ kind: "readmeImagesAtLeast", count: 1.5 },
			/count must be a whole number/,
		],
		[
			"a field on the test of CSS, which has none",
			{ kind: "cssPresent", globs: ["*.css"] },
			/'globs' is not a field here \(the fields are kind\)/,
		],
		[
			"a field on the test of a favicon, which has none",
			{ kind: "faviconPresent", feature: "icon" },
			/'feature' is not a field here \(the fields are kind\)/,
		],
	])("a predicate with %s", (_name, predicate, message) => {
		expect(
			errorsOf(
				withRule((rule) => {
					rule.predicate = predicate;
				}),
			).join("\n"),
		).toMatch(message);
	});

	it.each(["cssPresent", "faviconPresent"])(
		"takes the test %s, which is only its kind",
		(kind) => {
			const check = validatePack(
				withRule((rule) => {
					rule.predicate = { kind };
				}),
			);
			expect(check.ok && check.pack.rules[0]?.predicate).toEqual({ kind });
		},
	);

	it("a condition's predicate is held to the same rules", () => {
		const pack = withRule((rule) => {
			rule.condition = {
				predicate: { kind: "hostIn", hosts: ["nope"] },
				describes: "x",
			};
		});
		expect(errorsOf(pack).join("\n")).toMatch(
			/rule 1 condition predicate hosts: 'nope' is not a host/,
		);
	});

	it("a candidate's predicate is held to the same rules", () => {
		const pack = withRule((rule) => {
			rule.candidate = {
				predicate: { kind: "hostIn", hosts: ["nope"] },
				asks: "Is it?",
			};
		});
		expect(errorsOf(pack).join("\n")).toMatch(
			/rule 1 candidate predicate hosts: 'nope' is not a host/,
		);
	});

	it("a list over its limit, and an item over its length", () => {
		const long = withRule((rule) => {
			rule.predicate = {
				kind: "filesPresent",
				globs: Array.from(
					{ length: packLimits.listItems + 1 },
					(_, i) => `f${i}`,
				),
			};
		});
		expect(errorsOf(long).join("\n")).toMatch(
			/has 61 items, and at most 60 are allowed/,
		);
		const wide = withRule((rule) => {
			rule.predicate = {
				kind: "filesPresent",
				globs: ["x".repeat(packLimits.itemLength + 1)],
			};
		});
		expect(errorsOf(wide).join("\n")).toMatch(/is over 200 characters/);
	});

	it("says everything that is wrong at once, with the rule's number", () => {
		const pack = {
			...valid,
			name: "",
			rules: [
				{ ...valid.rules[0], level: "x" },
				{ ...valid.rules[0], id: "PROG-MINI-2", fix: "short" },
			],
		};
		const errors = errorsOf(pack);
		expect(errors).toHaveLength(3);
		expect(errors[0]).toMatch(/^the pack's name/);
		expect(errors[1]).toMatch(/^rule 1 level/);
		expect(errors[2]).toMatch(/^rule 2 fix/);
	});
});

describe("the text of a file", () => {
	it("that is not JSON is refused with that said", () => {
		expect(parsePack("{ nope")).toEqual({
			ok: false,
			errors: ["The text is not JSON: a pack file is one JSON object"],
		});
		expect(parsePack("")).toMatchObject({ ok: false });
	});

	it("that is JSON of the wrong shape is refused as a pack is", () => {
		expect(parsePack("[1]")).toMatchObject({ ok: false });
		expect(parsePack("null")).toMatchObject({ ok: false });
	});
});
