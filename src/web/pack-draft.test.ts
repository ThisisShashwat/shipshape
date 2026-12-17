import { describe, expect, it } from "vitest";
import { programs } from "../catalogue/programs/index.ts";
import { packLimits } from "../catalogue/programs/validate.ts";
import {
	blankPack,
	blankPredicate,
	blankRule,
	type DraftPack,
	type DraftRule,
	draftOf,
	kindInfo,
	kinds,
	packOf,
	suggestId,
} from "./pack-draft.ts";

// The editor's form as data: what a person types becomes a pack the validator accepts, and a pack
// that is being edited becomes a form again. The filled-in rules here are synthetic.

/** A draft that makes a valid pack, to change one thing in. */
function filled(change: (draft: DraftPack) => void = () => {}): DraftPack {
	const draft = blankPack("2026-12-13");
	draft.id = "mini";
	draft.name = "Mini";
	draft.page = "https://example.org/mini";
	const rule: DraftRule = {
		...blankRule(),
		title: "A .gitignore file",
		fix: "Add a .gitignore file that leaves out node_modules and .env.",
		says: "A .gitignore that excludes node_modules.",
		predicate: { kind: "filesPresent", list: ".gitignore", number: "" },
	};
	draft.rules = [rule];
	change(draft);
	return draft;
}

const errorsOf = (draft: DraftPack): readonly string[] => {
	const result = packOf(draft);
	if (result.ok) throw new Error("the draft was accepted");
	return result.errors;
};

describe("every built-in pack", () => {
	it.each(programs.map((pack) => [pack.id, pack] as const))(
		"%s: is a form and back to the same pack",
		(_id, pack) => {
			expect(packOf(draftOf(pack))).toEqual({ ok: true, pack });
		},
	);

	it("is covered by the kinds of test the editor offers: every kind a pack uses has a form", () => {
		const used = new Set(
			programs.flatMap((pack) =>
				pack.rules.flatMap((rule) => [
					rule.predicate.kind,
					...(rule.condition ? [rule.condition.predicate.kind] : []),
					...(rule.candidate ? [rule.candidate.predicate.kind] : []),
				]),
			),
		);
		for (const kind of used) expect(kinds).toContain(kind);
		expect(kinds).toHaveLength(15);
	});
});

describe("a program's status in a form", () => {
	it("is not on a new form: the pack it makes has none", () => {
		const result = packOf(filled());
		expect(result.ok && "status" in result.pack).toBe(false);
		expect(result.ok && "statusObserved" in result.pack).toBe(false);
	});

	it("is kept through an edit of a pack that came with one", () => {
		const made = packOf({
			...filled(),
			status: "ended",
			statusObserved: "2026-12-13",
		});
		expect(made.ok && made.pack).toMatchObject({
			status: "ended",
			statusObserved: "2026-12-13",
		});
		const edited = made.ok ? draftOf(made.pack) : filled();
		expect(edited).toMatchObject({
			status: "ended",
			statusObserved: "2026-12-13",
		});
		expect(packOf({ ...edited, name: "Mini, edited" })).toMatchObject({
			ok: true,
			pack: { name: "Mini, edited", status: "ended" },
		});
	});

	it("is refused, with its reason, when it is not one the list uses", () => {
		const draft = { ...filled(), statusObserved: "2026-12-13" };
		expect(errorsOf(draft).join("\n")).toMatch(/status must be one of/);
	});

	it("keeps the end date through an edit, with the status it comes with", () => {
		const made = packOf({
			...filled(),
			status: "ongoing",
			statusObserved: "2026-12-16",
			endDate: "2026-12-30",
		});
		expect(made.ok && made.pack).toMatchObject({ endDate: "2026-12-30" });
		const edited = made.ok ? draftOf(made.pack) : filled();
		expect(edited).toMatchObject({ endDate: "2026-12-30" });
		expect(packOf({ ...edited, name: "Mini, edited" })).toMatchObject({
			ok: true,
			pack: { name: "Mini, edited", endDate: "2026-12-30" },
		});
	});

	it("is refused when a form has an end date and no status", () => {
		const draft = { ...filled(), endDate: "2026-12-30" };
		expect(errorsOf(draft).join("\n")).toMatch(/endDate comes with a status/);
	});
});

describe("a rule's candidate in a form", () => {
	const candidate = {
		predicate: { kind: "filesPresent" as const, globs: ["*.csv"] },
		asks: "Is the list of parts in a CSV file under another name?",
	};

	it("is not on a new form: the rule it makes has none", () => {
		const result = packOf(filled());
		expect(result.ok && "candidate" in (result.pack.rules[0] ?? {})).toBe(
			false,
		);
	});

	it("is kept through an edit of a rule that came with one", () => {
		const draft = filled((made) => {
			const [rule] = made.rules;
			if (rule) rule.candidate = candidate;
		});
		const made = packOf(draft);
		expect(made.ok && made.pack.rules[0]?.candidate).toEqual(candidate);
		const edited = made.ok ? draftOf(made.pack) : filled();
		expect(edited.rules[0]?.candidate).toEqual(candidate);
		const retitled = edited.rules.map((rule) => ({ ...rule, title: "Other" }));
		expect(packOf({ ...edited, rules: retitled })).toMatchObject({
			ok: true,
			pack: { rules: [{ title: "Other", candidate }] },
		});
	});
});

describe("a filled-in form", () => {
	it("makes a pack, with the rule's id made from the pack's id and its place", () => {
		const result = packOf(
			filled((draft) => {
				draft.rules.push({ ...(draft.rules[0] as DraftRule), title: "Second" });
			}),
		);
		expect(result.ok && result.pack.rules.map((rule) => rule.id)).toEqual([
			"PROG-MINI-1",
			"PROG-MINI-2",
		]);
	});

	it("renumbers when a rule is taken out", () => {
		const result = packOf(
			filled((draft) => {
				const rule = draft.rules[0] as DraftRule;
				draft.rules = [rule, { ...rule, title: "B" }, { ...rule, title: "C" }];
				draft.rules.splice(1, 1);
			}),
		);
		expect(
			result.ok && result.pack.rules.map((rule) => [rule.id, rule.title]),
		).toEqual([
			["PROG-MINI-1", "A .gitignore file"],
			["PROG-MINI-2", "C"],
		]);
	});

	it("reads a list one item to a line, ignoring blank lines and the line ends of a pasted file", () => {
		const result = packOf(
			filled((draft) => {
				(draft.rules[0] as DraftRule).predicate.list =
					"a.txt\r\n\r\n  b.txt  \n";
			}),
		);
		expect(result.ok && result.pack.rules[0]?.predicate).toEqual({
			kind: "filesPresent",
			globs: ["a.txt", "b.txt"],
		});
	});

	it("writes names, hosts and words in lower case, as the engine compares them", () => {
		const make = (
			kind: "dependenciesAbsent" | "hostIn" | "readmeMentions",
			list: string,
		) =>
			packOf(
				filled((draft) => {
					(draft.rules[0] as DraftRule).predicate = { kind, list, number: "" };
				}),
			);
		const dependencies = make("dependenciesAbsent", "React\n@Scope/*");
		expect(dependencies.ok && dependencies.pack.rules[0]?.predicate).toEqual({
			kind: "dependenciesAbsent",
			names: ["react", "@scope/*"],
		});
		const hosts = make("hostIn", "Modrinth.com");
		expect(hosts.ok && hosts.pack.rules[0]?.predicate).toEqual({
			kind: "hostIn",
			hosts: ["modrinth.com"],
		});
		const words = make("readmeMentions", "Horizons");
		expect(words.ok && words.pack.rules[0]?.predicate).toEqual({
			kind: "readmeMentions",
			words: ["horizons"],
		});
	});

	it("reads a share as a percentage, without the noise of floating point", () => {
		const share = (percent: string) => {
			const result = packOf(
				filled((draft) => {
					(draft.rules[0] as DraftRule).predicate = {
						kind: "languagesWithin",
						list: "HTML",
						number: percent,
					};
				}),
			);
			return result.ok &&
				result.pack.rules[0]?.predicate.kind === "languagesWithin"
				? result.pack.rules[0].predicate.minShare
				: result;
		};
		expect(share("10")).toBe(0.1);
		expect(share("7")).toBe(0.07);
		expect(share("12.5")).toBe(0.125);
		expect(share("100")).toBe(1);
	});

	it("says a number that is not one, and an empty one", () => {
		const withNumber = (number: string) =>
			filled((draft) => {
				(draft.rules[0] as DraftRule).predicate = {
					kind: "topicsAtLeast",
					list: "",
					number,
				};
			});
		expect(errorsOf(withNumber("two")).join()).toContain(
			"rule 1 predicate count must be a whole number from 1 up to 1000",
		);
		expect(errorsOf(withNumber("")).join()).toContain(
			"count must be a whole number",
		);
		expect(errorsOf(withNumber("0")).join()).toContain(
			"count must be a whole number",
		);
	});

	it("leaves out a condition that is switched off, and keeps one that is on", () => {
		const off = packOf(
			filled((draft) => {
				const rule = draft.rules[0] as DraftRule;
				rule.describes = "left over";
				rule.condition = { kind: "filesPresent", list: "x", number: "" };
			}),
		);
		expect(off.ok && off.pack.rules[0]).not.toHaveProperty("condition");
		const on = packOf(
			filled((draft) => {
				const rule = draft.rules[0] as DraftRule;
				rule.conditional = true;
				rule.describes = "a KiCad PCB project";
				rule.condition = {
					kind: "filesPresent",
					list: "*.kicad_pcb",
					number: "",
				};
			}),
		);
		expect(on.ok && on.pack.rules[0]?.condition).toEqual({
			predicate: { kind: "filesPresent", globs: ["*.kicad_pcb"] },
			describes: "a KiCad PCB project",
		});
	});

	it("says a condition with nothing to say what it is for", () => {
		const errors = errorsOf(
			filled((draft) => {
				const rule = draft.rules[0] as DraftRule;
				rule.conditional = true;
				rule.condition = { kind: "filesPresent", list: "x", number: "" };
			}),
		);
		expect(errors.join()).toContain("rule 1 condition describes must be text");
	});

	it("takes a list of project types as the audience, and says an empty one", () => {
		const types = packOf(
			filled((draft) => {
				const rule = draft.rules[0] as DraftRule;
				rule.audience = "types";
				rule.types = ["hardware"];
			}),
		);
		expect(types.ok && types.pack.rules[0]?.appliesTo).toEqual(["hardware"]);
		const none = errorsOf(
			filled((draft) => {
				(draft.rules[0] as DraftRule).audience = "types";
			}),
		);
		expect(none.join()).toContain("rule 1 appliesTo must be");
	});

	it("leaves out a rule's own page when it is empty", () => {
		const result = packOf(filled());
		expect(result.ok && result.pack.rules[0]).not.toHaveProperty("page");
		const own = packOf(
			filled((draft) => {
				(draft.rules[0] as DraftRule).page = " https://example.org/other ";
			}),
		);
		expect(own.ok && own.pack.rules[0]?.page).toBe("https://example.org/other");
	});

	it("trims what is typed around a name, a title and the advice", () => {
		const result = packOf(
			filled((draft) => {
				draft.name = "  Mini  ";
				(draft.rules[0] as DraftRule).title = "  A title ";
			}),
		);
		expect(
			result.ok && [result.pack.name, result.pack.rules[0]?.title],
		).toEqual(["Mini", "A title"]);
	});
});

describe("a form with nothing filled in", () => {
	it("says what is missing, the pack first and then the rule by its number", () => {
		const errors = errorsOf(blankPack("2026-12-13"));
		expect(errors[0]).toMatch(
			/^the pack's id must be lower case letters and digits only/,
		);
		expect(errors.join("\n")).toContain("the pack's name must be");
		expect(errors.join("\n")).toContain(
			"the pack's page must be an https address",
		);
	});

	it("says the rule's own gaps once the pack's id is there", () => {
		const errors = errorsOf({
			...blankPack("2026-12-13"),
			id: "mini",
			name: "Mini",
			page: "https://example.org/x",
		});
		expect(errors.join("\n")).toContain("rule 1 title must be");
		expect(errors.join("\n")).toContain("rule 1 fix must be");
		expect(errors.join("\n")).toContain("rule 1 says must be");
		expect(errors.join("\n")).toContain(
			"rule 1 predicate globs must be a list with at least one item",
		);
	});

	it("starts a test with the number its kind usually needs", () => {
		expect(blankPredicate("languagesWithin").number).toBe("10");
		expect(blankPredicate("topicsAtLeast").number).toBe("1");
		expect(blankPredicate("filesPresent").number).toBe("");
	});
});

describe("the kinds of test", () => {
	/** A test that is a question of its own, with nothing for a person to type. */
	const needsNothing = ["cssPresent", "faviconPresent"];

	it("each has a label, and a list, a number or a choice to fill, unless it needs nothing", () => {
		for (const kind of kinds) {
			const info = kindInfo[kind];
			expect(info.label.length).toBeGreaterThan(5);
			expect(
				info.list !== undefined ||
					info.number !== undefined ||
					info.choice !== undefined,
				kind,
			).toBe(!needsNothing.includes(kind));
		}
	});
});

describe("a test that needs nothing typed", () => {
	const withKind = (kind: "cssPresent" | "faviconPresent") =>
		filled((draft) => {
			const [rule] = draft.rules;
			if (rule) rule.predicate = blankPredicate(kind);
		});

	it.each(["cssPresent", "faviconPresent"] as const)(
		"%s makes a pack whose test is only its kind, and comes back as the same form",
		(kind) => {
			const result = packOf(withKind(kind));
			expect(result).toMatchObject({ ok: true });
			if (result.ok) {
				expect(result.pack.rules[0]?.predicate).toEqual({ kind });
				expect(draftOf(result.pack).rules[0]?.predicate).toEqual({
					kind,
					list: "",
					number: "",
				});
			}
		},
	);

	it("ignores what was typed under another kind before the kind was changed", () => {
		const typed = filled((draft) => {
			const [rule] = draft.rules;
			if (rule)
				rule.predicate = {
					kind: "faviconPresent",
					list: "*.ico",
					number: "5",
				};
		});
		const result = packOf(typed);
		expect(result.ok && result.pack.rules[0]?.predicate).toEqual({
			kind: "faviconPresent",
		});
	});
});

describe("a test that is a choice, not a list", () => {
	const pages = (feature: string): DraftPack =>
		filled((draft) => {
			const [rule] = draft.rules;
			if (rule)
				rule.predicate = { kind: "pagesWithout", list: feature, number: "" };
		});

	it("starts with its first option", () => {
		expect(blankPredicate("pagesWithout").list).toBe("css");
		expect(blankPredicate("filesPresent").list).toBe("");
	});

	it.each(["css", "javascript"])(
		"makes a pack whose test is for %s",
		(feature) => {
			const result = packOf(pages(feature));
			expect(result).toMatchObject({ ok: true });
			if (result.ok) {
				expect(result.pack.rules[0]?.predicate).toEqual({
					kind: "pagesWithout",
					feature,
				});
				expect(draftOf(result.pack).rules[0]?.predicate).toEqual({
					kind: "pagesWithout",
					list: feature,
					number: "",
				});
			}
		},
	);

	it("says what is wrong with a word that is not an option", () => {
		expect(errorsOf(pages("html")).join("\n")).toContain(
			'rule 1 predicate feature must be "css" or "javascript"',
		);
	});
});

describe("the id to suggest for a name", () => {
	it.each([
		["You Spud, We Spud", "youspudwespud"],
		["Hack-Craft 2", "hackcraft2"],
		["   ", ""],
		["Ünï", "n"],
	])("%s is %s", (name, id) => {
		expect(suggestId(name)).toBe(id);
	});

	it("is cut to what an id may be", () => {
		expect(suggestId("a".repeat(100))).toHaveLength(packLimits.idLength);
	});
});
