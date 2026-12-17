import type { AppliesTo, Level } from "./rule.ts";

/**
 * One test of the facts that a program's rule is made of. Each kind reads only what every check
 * already gathers (the repository, its files, README and languages, and the Playable URL's address),
 * so a program's rules cost no request of their own, except `pagesWithout`, `cssPresent` and
 * `faviconPresent`, which make the check read a few of the project's HTML pages. Globs are matched against the path of a file
 * without regard to case: `bom.csv` finds that name in any folder, `pcb/*.csv` one folder only.
 */
export type Predicate =
	/** Every language with at least `minShare` (0 to 1) of the code's bytes is one of `allowed`. Build scripts and config files stay under it. */
	| { kind: "languagesWithin"; allowed: readonly string[]; minShare: number }
	/** At least one file matches one of the globs. */
	| { kind: "filesPresent"; globs: readonly string[] }
	/** No file matches any of the globs. */
	| { kind: "filesAbsent"; globs: readonly string[] }
	/** At least one of the packages is declared in a `package.json` or `requirements.txt` the repository has. */
	| { kind: "dependenciesPresent"; names: readonly string[] }
	/** None of the packages is declared there. */
	| { kind: "dependenciesAbsent"; names: readonly string[] }
	/** The files that match `among` add up to at most `kb` kilobytes, read as 1,000 bytes; up to 1,024 bytes a kilobyte is a warning, since the page does not say which it means. */
	| { kind: "sizeAtMostKb"; kb: number; among: readonly string[] }
	/** The repository has at least this many topics. */
	| { kind: "topicsAtLeast"; count: number }
	/** The Playable URL is on one of the hosts (`example.com`, or `*.example.com` for any subdomain). */
	| { kind: "hostIn"; hosts: readonly string[] }
	/** The Playable URL is on none of the hosts. */
	| { kind: "hostNotIn"; hosts: readonly string[] }
	/** The README names at least one of the words or phrases. */
	| { kind: "readmeMentions"; words: readonly string[] }
	/** The README has a heading with at least one of the words or phrases in it. */
	| { kind: "readmeSection"; words: readonly string[] }
	/** The README shows at least this many pictures (badges do not count). */
	| { kind: "readmeImagesAtLeast"; count: number }
	/**
	 * None of the repository's HTML pages holds the feature: CSS (a style element, a style attribute or
	 * a link to a stylesheet) or JavaScript (a script, an event handler attribute or a `javascript:`
	 * link). A rule about files cannot see these, since they are not files. The first few pages are read
	 * (one request each, none against the API limit), so this is the one kind that asks for more than
	 * the facts every check gathers.
	 */
	| { kind: "pagesWithout"; feature: "css" | "javascript" }
	/**
	 * The project has CSS of its own: a `.css` file, or an HTML page that holds a style element or a
	 * style attribute (a link to a stylesheet is not counted). A page with its styles in a style tag has
	 * CSS and no file. The pages are read, like `pagesWithout`'s, but only matter when there is no file.
	 */
	| { kind: "cssPresent" }
	/**
	 * The project has a favicon: a file named `favicon` or `icon` (any extension) or an `.ico` file, or an
	 * HTML page with a link tag whose `rel` is `icon` (a `data:` address, an emoji or inline picture, is no
	 * file). Read like `cssPresent`: the pages only matter when there is no file.
	 */
	| { kind: "faviconPresent" };

/** One requirement that a program adds on top of the universal ones. */
export type ProgramRule = {
	/** `PROG-<PROGRAM>-<n>`: the program's id in capitals, then the rule's number in the pack, from 1. */
	id: string;
	title: string;
	/** `required` for what the page says must or must not be; `recommended` for what it says should. */
	level: Level;
	appliesTo: AppliesTo;
	/**
	 * The rule is for projects of one kind within the types it applies to (a Gerber file is asked of
	 * a project that has a PCB, not of every hardware project). When the predicate is not met the
	 * rule is not applicable, with `describes` in the sentence: "This rule is for projects that have ...".
	 */
	condition?: { predicate: Predicate; describes: string };
	predicate: Predicate;
	/**
	 * Another way the thing the rule asks for may be there, for a rule whose predicate reads a name (a
	 * file called `*bom*.csv`, a heading called BOM, a host). When the predicate is not met and this
	 * one is, the rule is not failed: a person is asked, with `asks` after what both found, since a
	 * name cannot tell that a file is not the thing under another name. When neither is met the rule
	 * fails as before.
	 */
	candidate?: { predicate: Predicate; asks: string };
	/** Advice for the maker when the rule fails or warns. */
	fix: string;
	/** The sentence of the program's page that the rule comes from, in the page's words; a rule that comes from a list says which list item. */
	says: string;
	/** The page the sentence is on, when it is not the pack's own page. */
	page?: string;
};

/**
 * Whether a rule can raise a question for a person: it has a candidate, or its test looks for
 * English words in the README, which a README in another language cannot be judged by.
 */
export const mayAsk = ({ candidate, predicate }: ProgramRule): boolean =>
	candidate !== undefined ||
	predicate.kind === "readmeMentions" ||
	predicate.kind === "readmeSection";

/**
 * What Hack Club's public list of programs gave a program: `upcoming`, `ongoing` or `ended`, as the
 * list words it; `unlisted` when the list has no entry for it (a program whose page lives elsewhere).
 */
export const programStatuses = [
	"upcoming",
	"ongoing",
	"ended",
	"unlisted",
] as const;
export type ProgramStatus = (typeof programStatuses)[number];

/** The extra rules of one program, read from its public page. A pack never states what its page does not. */
export type ProgramPack = {
	/** The word a person types: `--program macondo`. Lower case, letters and digits. */
	id: string;
	/** The program's name as it writes it. */
	name: string;
	/** The public page the rules come from. */
	page: string;
	/** The day the page was read, in UTC: `2026-12-12`. */
	readOn: string;
	/**
	 * The program's status in the list on `statusObserved`. A pack is made for a program that was live
	 * when surveyed and stays when the program ends (late reviews, resubmissions and copies still use
	 * it), so this says whether more reviews are coming. Both fields or neither: a pack of your own may
	 * leave them out.
	 */
	status?: ProgramStatus;
	/** The day the status was read, in UTC: `2026-12-13`. */
	statusObserved?: string;
	/**
	 * The end date the list gave the program on `statusObserved`, a day (`2026-12-30`). Only with a
	 * status, and left out for a program whose list entry has none.
	 */
	endDate?: string;
	rules: readonly ProgramRule[];
};
