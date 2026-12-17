import {
	type PageFeature,
	type PageUse,
	pagesToRead,
	pageUses,
} from "../analyse/pages.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { Predicate } from "../model/program.ts";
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

/**
 * Whether the first few HTML pages hold CSS or JavaScript, which a rule about files cannot see (a
 * style element or an inline script is not a file). A page that holds it fails the rule. A page that
 * was not read in full (too large, or it could not be fetched) and the pages beyond the first few are
 * said, and when nothing was found in the pages that were read they make the result a warning, not a
 * pass.
 */
export function pagesWithout(
	{ feature }: Of<"pagesWithout">,
	facts: Facts,
): Outcome {
	const name = featureName[feature];
	const tree = gathered(facts.tree, "The list of files");
	if (!tree.ok) return unreadable("The list of files", tree);
	const { read, total } = pagesToRead(tree.value);
	const cut = tree.value.truncated
		? " The host cut the list of files, so a page may be missing from it."
		: "";
	if (total === 0) {
		return {
			kind: cut === "" ? "met" : "borderline",
			summary:
				cut === ""
					? `The repository has no HTML page, so no page holds ${name}.`
					: `shipshape saw no HTML page.${cut}`,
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
			kind: "borderline",
			summary: `The pages were not read in this check, so shipshape cannot say whether they hold ${name}. Check the project again with this program chosen.`,
			evidence: [
				{ label: "Pages", value: `${counted(total, "HTML page")}, not read` },
			],
		};
	}
	if (!pages.ok) return unreadable("The HTML pages", pages);
	const found: string[] = [];
	const holding: string[] = [];
	const notRead: string[] = [];
	for (const path of read) {
		const page = pages.value[path];
		if (!page?.ok) {
			notRead.push(path);
			continue;
		}
		const uses = pageUses(page.text, feature);
		if (uses.length > 0) {
			found.push(usesText(path, uses));
			holding.push(path);
		} else if (page.truncated) notRead.push(path);
	}
	const beyond = total - read.length;
	const evidence: Evidence[] = [
		{
			label: "Pages read",
			value: `${read.length - notRead.length} of ${total}: ${listed(read.filter((path) => !notRead.includes(path)))}`,
			url: pages.source.url,
			source: pages.source,
		},
		{
			label: `${name} found`,
			value: found.length > 0 ? found.join("\n") : "none",
		},
	];
	if (holding.length > 0) {
		return {
			kind: "notMet",
			summary: `${listed(holding, 3)} ${holding.length === 1 ? "holds" : "hold"} ${name}, which the program does not allow.`,
			evidence,
		};
	}
	const left = [
		...(beyond > 0
			? [
					`${counted(beyond, "page")} beyond the first ${read.length} ${beyond === 1 ? "was" : "were"} not read`,
				]
			: []),
		...(notRead.length > 0
			? [`${counted(notRead.length, "page")} could not be read in full`]
			: []),
	];
	if (left.length > 0 || cut !== "") {
		const but =
			left.length > 0 ? `, but ${left.join(" and ")}, so one of those may` : "";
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
