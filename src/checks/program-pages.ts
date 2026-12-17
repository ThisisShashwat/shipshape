import {
	type PageFeature,
	type PageUse,
	pageOwnCss,
	pagesToRead,
	pageUses,
} from "../analyse/pages.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { Predicate } from "../model/program.ts";
import { filesPresent } from "./program-files.ts";
import { counted, listed } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

type Of<K extends Predicate["kind"]> = Extract<Predicate, { kind: K }>;

const featureName: Record<PageFeature, string> = {
	css: "CSS",
	javascript: "JavaScript",
};

/** `index.html: 1 style element, 2 style attributes`. */
const usesText = (path: string, uses: readonly PageUse[]): string =>
	`${path}: ${uses.map(({ what, count }) => counted(count, what)).join(", ")}`;

/** What a look at the first few HTML pages found. */
type Looked = {
	/** The pages the repository has in all, the ones beyond the first few too. */
	total: number;
	/** The pages that were read in full. */
	read: string[];
	/** The pages that hold what was looked for. */
	holding: string[];
	/** What the look did not cover, as the end of a sentence (", but 2 pages ... were not read, so one of those may"), or nothing. */
	but: string;
	/** The note that the host cut the list of files, or nothing. */
	cut: string;
	/** Whether a page that does not show the feature could still hold it: one was not read in full, there are more pages, or the list of files was cut. */
	unsure: boolean;
	evidence: Evidence[];
};

/**
 * Look at the first few HTML pages for something: `usesOf` says how a page holds it. A page that
 * was not read in full (too large, or it could not be fetched) and the pages beyond the first few
 * are said, since they leave room for the feature to be somewhere that was not looked at. Nothing
 * to look at (the pages were not read in this check, or could not be) ends the look with the
 * outcome the rule should give.
 */
function lookAtPages(
	facts: Facts,
	name: string,
	usesOf: (html: string) => PageUse[],
): Looked | { stop: Outcome } {
	const tree = gathered(facts.tree, "The list of files");
	if (!tree.ok) return { stop: unreadable("The list of files", tree) };
	const { read: first, total } = pagesToRead(tree.value);
	const cut = tree.value.truncated
		? " The host cut the list of files, so a page may be missing from it."
		: "";
	if (total === 0) {
		return {
			total,
			read: [],
			holding: [],
			but: "",
			cut,
			unsure: cut !== "",
			evidence: [
				{
					label: "Pages",
					value: "none",
					url: tree.source.url,
					source: tree.source,
				},
			],
		};
	}
	const pages = facts.pages;
	if (pages === undefined) {
		return {
			stop: {
				kind: "borderline",
				summary: `The pages were not read in this check, so shipshape cannot say whether they hold ${name}. Check the project again with this program chosen.`,
				evidence: [
					{ label: "Pages", value: `${counted(total, "HTML page")}, not read` },
				],
			},
		};
	}
	if (!pages.ok) return { stop: unreadable("The HTML pages", pages) };
	const found: string[] = [];
	const holding: string[] = [];
	const notRead: string[] = [];
	for (const path of first) {
		const page = pages.value[path];
		if (!page?.ok) {
			notRead.push(path);
			continue;
		}
		const uses = usesOf(page.text);
		if (uses.length > 0) {
			found.push(usesText(path, uses));
			holding.push(path);
		} else if (page.truncated) notRead.push(path);
	}
	const read = first.filter((path) => !notRead.includes(path));
	const beyond = total - first.length;
	const left = [
		...(beyond > 0
			? [
					`${counted(beyond, "page")} beyond the first ${first.length} ${beyond === 1 ? "was" : "were"} not read`,
				]
			: []),
		...(notRead.length > 0
			? [`${counted(notRead.length, "page")} could not be read in full`]
			: []),
	];
	return {
		total,
		read,
		holding,
		but:
			left.length > 0 ? `, but ${left.join(" and ")}, so one of those may` : "",
		cut,
		unsure: left.length > 0 || cut !== "",
		evidence: [
			{
				label: "Pages read",
				value: `${read.length} of ${total}: ${listed(read)}`,
				url: pages.source.url,
				source: pages.source,
			},
			{
				label: `${name} found`,
				value: found.length > 0 ? found.join("\n") : "none",
			},
		],
	};
}

/**
 * Whether the first few HTML pages hold CSS or JavaScript, which a rule about files cannot see (a
 * style element or an inline script is not a file). A page that holds it fails the rule. When
 * nothing was found in the pages that were read, what was not read makes the result a warning,
 * not a pass.
 */
export function pagesWithout(
	{ feature }: Of<"pagesWithout">,
	facts: Facts,
): Outcome {
	const name = featureName[feature];
	const looked = lookAtPages(facts, name, (html) => pageUses(html, feature));
	if ("stop" in looked) return looked.stop;
	const { total, read, holding, but, cut, unsure, evidence } = looked;
	if (total === 0) {
		return {
			kind: unsure ? "borderline" : "met",
			summary: unsure
				? `shipshape saw no HTML page.${cut}`
				: `The repository has no HTML page, so no page holds ${name}.`,
			evidence,
		};
	}
	if (holding.length > 0) {
		return {
			kind: "notMet",
			summary: `${listed(holding, 3)} ${holding.length === 1 ? "holds" : "hold"} ${name}, which the program does not allow.`,
			evidence,
		};
	}
	if (unsure) {
		return {
			kind: "borderline",
			summary: `None of the pages shipshape read holds ${name}${but}.${cut}`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary:
			total === 1
				? `The page ${read[0]} holds no ${name}.`
				: `None of the ${total} HTML pages holds ${name}.`,
		evidence,
	};
}

/**
 * Whether the project has CSS of its own: a `.css` file, or a page that holds a style element or a
 * style attribute. A rule that asks for "a CSS file" is met by either, since a page with its
 * styles in a style tag has CSS and no file. The files are looked at first; the pages only matter
 * (and are only looked at) when there is no such file.
 */
export function cssPresent(_: Of<"cssPresent">, facts: Facts): Outcome {
	const file = filesPresent({ kind: "filesPresent", globs: ["*.css"] }, facts);
	if (file.kind === "met" || file.kind === "unavailable") return file;
	const looked = lookAtPages(facts, "CSS", pageOwnCss);
	if ("stop" in looked) {
		return {
			...looked.stop,
			summary: `${file.summary} ${looked.stop.summary}`,
		};
	}
	const { total, holding, but, cut, unsure, evidence } = looked;
	if (total === 0) return file;
	const none = "The repository has no file named *.css";
	const all = [
		...(file.kind === "notMet" || file.kind === "borderline"
			? file.evidence
			: []),
		...evidence,
	];
	if (holding.length > 0) {
		return {
			kind: "met",
			summary: `${none}, but ${listed(holding, 3)} ${holding.length === 1 ? "holds" : "hold"} CSS of its own (a style element or a style attribute).`,
			evidence: all,
		};
	}
	if (unsure) {
		return {
			kind: "borderline",
			summary: `${none}, and none of the pages shipshape read holds CSS of its own${but}.${cut}`,
			evidence: all,
		};
	}
	return {
		kind: "notMet",
		summary: `${none}, and ${total === 1 ? "its page holds no style element or style attribute" : `none of its ${total} HTML pages holds a style element or a style attribute`}.`,
		evidence: all,
	};
}
