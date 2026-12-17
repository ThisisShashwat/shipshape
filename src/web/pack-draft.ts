// The pack editor's form, as plain data. A person types text (a list of patterns one to a line, a
// share as a percentage), so a draft holds strings and the pack the engine runs holds numbers and
// lists: `packOf` turns one into the other and hands it to the validator, `draftOf` goes the other
// way for a pack that is being edited. Every built-in pack goes through both and comes back the
// same (a test), which is what makes "a pack made in the editor" the same thing as a built-in one.
import {
	type PackCheck,
	packLimits,
	validatePack,
} from "../catalogue/programs/validate.ts";
import type {
	Predicate,
	ProgramPack,
	ProgramRule,
	ProgramStatus,
} from "../model/program.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { AppliesTo, Level } from "../model/rule.ts";

export type Kind = Predicate["kind"];

/** What a kind of test needs from the person, and how to say it. */
export type KindInfo = {
	label: string;
	/** The list it holds, if any: what each line is. */
	list?: { label: string; hint: string };
	/** The number it holds, if any. */
	number?: { label: string; hint: string; start: string };
	/** One of a few words, kept in the draft's `list` (the first is the start): the editor shows a menu, not a box to type in. */
	choice?: {
		label: string;
		hint: string;
		options: readonly { value: string; label: string }[];
	};
};

export const kindInfo: Record<Kind, KindInfo> = {
	filesPresent: {
		label: "A file is in the repository",
		list: {
			label: "File names or patterns",
			hint: "One to a line, such as bom.csv or *.kicad_pcb. A name with no slash matches in any folder, one that starts with a slash (/license) only at the top; capitals do not matter.",
		},
	},
	filesAbsent: {
		label: "No such file is in the repository",
		list: {
			label: "File names or patterns",
			hint: "One to a line, such as *.mcreator. A name with no slash matches in any folder, one that starts with a slash only at the top.",
		},
	},
	dependenciesPresent: {
		label: "A package is declared",
		list: {
			label: "Package names",
			hint: "One to a line, in lower case. Any one of them meets the rule. A name ending in * is a whole scope, such as @react-three/*.",
		},
	},
	dependenciesAbsent: {
		label: "No such package is declared",
		list: {
			label: "Package names",
			hint: "One to a line, in lower case. The rule fails if any is declared in a package.json or requirements.txt.",
		},
	},
	languagesWithin: {
		label: "The code is only in these languages",
		list: {
			label: "Allowed languages",
			hint: "One to a line, as GitHub names them: HTML, CSS, JavaScript.",
		},
		number: {
			label: "Languages with at least this share of the code count (percent)",
			hint: "10 means a language under a tenth of the code is let through, so a build script does not fail the rule.",
			start: "10",
		},
	},
	sizeAtMostKb: {
		label: "Files add up to at most a size",
		list: {
			label: "Files that count",
			hint: "One pattern to a line, such as *.html or *.js.",
		},
		number: {
			label: "At most (kilobytes)",
			hint: "A kilobyte is read as 1,000 bytes; up to 1,024 it is a warning, since a page rarely says which it means.",
			start: "10",
		},
	},
	topicsAtLeast: {
		label: "The repository has topics",
		number: {
			label: "At least this many topics",
			hint: "The topics under About on the repository's page.",
			start: "1",
		},
	},
	hostIn: {
		label: "The Playable URL is on one of these hosts",
		list: {
			label: "Hosts",
			hint: "One to a line: example.com, or *.example.com for any subdomain.",
		},
	},
	hostNotIn: {
		label: "The Playable URL is on none of these hosts",
		list: {
			label: "Hosts",
			hint: "One to a line: example.com, or *.example.com for any subdomain.",
		},
	},
	readmeMentions: {
		label: "The README names a word",
		list: {
			label: "Words or phrases",
			hint: "One to a line, in lower case. Any one of them meets the rule.",
		},
	},
	readmeSection: {
		label: "The README has a heading with a word in it",
		list: {
			label: "Words or phrases",
			hint: "One to a line, in lower case, such as steps to reproduce.",
		},
	},
	readmeImagesAtLeast: {
		label: "The README shows pictures",
		number: {
			label: "At least this many pictures",
			hint: "Badges do not count.",
			start: "1",
		},
	},
	pagesWithout: {
		label: "No HTML page holds CSS or JavaScript",
		choice: {
			label: "What the pages must not hold",
			hint: "The first eight HTML pages are read. CSS is a style element, a style attribute or a link to a stylesheet; JavaScript is a script, an event handler such as onclick, or a javascript: link.",
			options: [
				{ value: "css", label: "CSS" },
				{ value: "javascript", label: "JavaScript" },
			],
		},
	},
	cssPresent: {
		label:
			"The project has CSS: a .css file, or a style element or style attribute in a page",
	},
	faviconPresent: {
		label:
			"The project has a favicon: a favicon or icon file, an .ico file, or an icon linked in a page",
	},
};

/** The kinds in the order the editor offers them. */
export const kinds = Object.keys(kindInfo) as Kind[];

export type DraftPredicate = {
	kind: Kind;
	/** The list, one item to a line. */
	list: string;
	/** The number, as typed (a share is in percent). */
	number: string;
};

export type Audience = "all" | "software" | "types";

export type DraftRule = {
	title: string;
	level: Level;
	audience: Audience;
	types: ProjectType[];
	predicate: DraftPredicate;
	/** Whether the rule is only for projects that meet a second test. */
	conditional: boolean;
	condition: DraftPredicate;
	/** What the rule is for, as the sentence "This rule is for projects that have ...". */
	describes: string;
	fix: string;
	says: string;
	/** The page the sentence is on, when it is not the pack's own; empty for none. */
	page: string;
	/** Not a field of the form: a rule that came with a candidate (a built-in pack's, or a file's) keeps it through an edit. */
	candidate?: ProgramRule["candidate"];
};

export type DraftPack = {
	id: string;
	name: string;
	page: string;
	readOn: string;
	/** Not a field of the form: a pack that came with a status keeps it through an edit. */
	status?: ProgramStatus;
	statusObserved?: string;
	endDate?: string;
	rules: DraftRule[];
};

/** A test of a kind with nothing typed yet. */
export function blankPredicate(kind: Kind = "filesPresent"): DraftPredicate {
	return {
		kind,
		list: kindInfo[kind].choice?.options[0]?.value ?? "",
		number: kindInfo[kind].number?.start ?? "",
	};
}

export function blankRule(): DraftRule {
	return {
		title: "",
		level: "recommended",
		audience: "all",
		types: [],
		predicate: blankPredicate(),
		conditional: false,
		condition: blankPredicate(),
		describes: "",
		fix: "",
		says: "",
		page: "",
	};
}

/** A pack with one rule to fill in. `today` is the day the page is being read: `2026-12-13`. */
export function blankPack(today: string): DraftPack {
	return {
		id: "",
		name: "",
		page: "https://",
		readOn: today,
		rules: [blankRule()],
	};
}

/** The id to suggest for a name: its letters and digits in lower case, cut to what an id may be. */
export function suggestId(name: string): string {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]/g, "")
		.slice(0, packLimits.idLength);
}

const lines = (text: string): string[] =>
	text
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter((line) => line !== "");

/** A share in percent as the 0 to 1 the engine reads, without the noise of floating point (7 percent is 0.07). */
const share = (percent: number): number => Math.round(percent * 100) / 10000;
const percentOf = (fraction: number): string =>
	String(Math.round(fraction * 10000) / 100);

/** What a draft test says, as the object the validator reads; a number that is not one stays NaN so that it is said. */
function predicateValue(draft: DraftPredicate): Record<string, unknown> {
	const number = draft.number.trim() === "" ? Number.NaN : Number(draft.number);
	const list = lines(draft.list);
	switch (draft.kind) {
		case "languagesWithin":
			return { kind: draft.kind, allowed: list, minShare: share(number) };
		case "filesPresent":
		case "filesAbsent":
			return { kind: draft.kind, globs: list };
		case "dependenciesPresent":
		case "dependenciesAbsent":
			return {
				kind: draft.kind,
				names: list.map((name) => name.toLowerCase()),
			};
		case "sizeAtMostKb":
			return { kind: draft.kind, kb: number, among: list };
		case "topicsAtLeast":
		case "readmeImagesAtLeast":
			return { kind: draft.kind, count: number };
		case "hostIn":
		case "hostNotIn":
			return {
				kind: draft.kind,
				hosts: list.map((host) => host.toLowerCase()),
			};
		case "readmeMentions":
		case "readmeSection":
			return {
				kind: draft.kind,
				words: list.map((word) => word.toLowerCase()),
			};
		case "pagesWithout":
			return { kind: draft.kind, feature: list[0] ?? "" };
		case "cssPresent":
		case "faviconPresent":
			return { kind: draft.kind };
	}
}

function ruleValue(draft: DraftRule, id: string): Record<string, unknown> {
	const appliesTo: AppliesTo | readonly ProjectType[] =
		draft.audience === "types" ? draft.types : draft.audience;
	return {
		id,
		title: draft.title.trim(),
		level: draft.level,
		appliesTo,
		...(draft.conditional
			? {
					condition: {
						predicate: predicateValue(draft.condition),
						describes: draft.describes.trim(),
					},
				}
			: {}),
		predicate: predicateValue(draft.predicate),
		...(draft.candidate ? { candidate: draft.candidate } : {}),
		fix: draft.fix.trim(),
		says: draft.says.trim(),
		...(draft.page.trim() === "" ? {} : { page: draft.page.trim() }),
	};
}

/**
 * The pack a draft describes, or every reason it is not one. The rules' ids are made here from the
 * pack's id and each rule's place, so a person never types one and deleting a rule renumbers.
 */
export function packOf(draft: DraftPack): PackCheck {
	const prefix = `PROG-${draft.id.toUpperCase()}`;
	return validatePack({
		id: draft.id,
		name: draft.name.trim(),
		page: draft.page.trim(),
		readOn: draft.readOn.trim(),
		status: draft.status,
		statusObserved: draft.statusObserved,
		endDate: draft.endDate,
		rules: draft.rules.map((rule, index) =>
			ruleValue(rule, `${prefix}-${index + 1}`),
		),
	});
}

function draftPredicate(predicate: Predicate): DraftPredicate {
	switch (predicate.kind) {
		case "languagesWithin":
			return {
				kind: predicate.kind,
				list: predicate.allowed.join("\n"),
				number: percentOf(predicate.minShare),
			};
		case "filesPresent":
		case "filesAbsent":
			return {
				kind: predicate.kind,
				list: predicate.globs.join("\n"),
				number: "",
			};
		case "dependenciesPresent":
		case "dependenciesAbsent":
			return {
				kind: predicate.kind,
				list: predicate.names.join("\n"),
				number: "",
			};
		case "sizeAtMostKb":
			return {
				kind: predicate.kind,
				list: predicate.among.join("\n"),
				number: String(predicate.kb),
			};
		case "topicsAtLeast":
		case "readmeImagesAtLeast":
			return {
				kind: predicate.kind,
				list: "",
				number: String(predicate.count),
			};
		case "hostIn":
		case "hostNotIn":
			return {
				kind: predicate.kind,
				list: predicate.hosts.join("\n"),
				number: "",
			};
		case "readmeMentions":
		case "readmeSection":
			return {
				kind: predicate.kind,
				list: predicate.words.join("\n"),
				number: "",
			};
		case "pagesWithout":
			return { kind: predicate.kind, list: predicate.feature, number: "" };
		case "cssPresent":
		case "faviconPresent":
			return { kind: predicate.kind, list: "", number: "" };
	}
}

function draftRule(rule: ProgramRule): DraftRule {
	const audience: Audience =
		rule.appliesTo === "all" || rule.appliesTo === "software"
			? rule.appliesTo
			: "types";
	return {
		title: rule.title,
		level: rule.level,
		audience,
		types: Array.isArray(rule.appliesTo) ? [...rule.appliesTo] : [],
		predicate: draftPredicate(rule.predicate),
		conditional: rule.condition !== undefined,
		condition: rule.condition
			? draftPredicate(rule.condition.predicate)
			: blankPredicate(),
		describes: rule.condition?.describes ?? "",
		fix: rule.fix,
		says: rule.says,
		page: rule.page ?? "",
		...(rule.candidate ? { candidate: rule.candidate } : {}),
	};
}

/** A pack as a draft, to be edited. */
export function draftOf(pack: ProgramPack): DraftPack {
	return {
		id: pack.id,
		name: pack.name,
		page: pack.page,
		readOn: pack.readOn,
		status: pack.status,
		statusObserved: pack.statusObserved,
		endDate: pack.endDate,
		rules: pack.rules.map(draftRule),
	};
}
