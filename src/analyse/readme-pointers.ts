import {
	githubRepositoryPage,
	instructionPath,
	notInstructionFile,
	stepsLinkWords,
} from "../catalogue/readme-words.ts";
import type {
	ReadmeLink,
	ReadmeSection,
	ReadmeSummary,
} from "../model/readme.ts";
import { localPathOf } from "./readme-targets.ts";
import { termsIn } from "./words.ts";

/**
 * Whether a link sends the reader to written instructions elsewhere: a text page or folder of the
 * repository (a relative link), a file, folder or wiki page of a repository on GitHub, or a link
 * worded as documentation ("our documentation", "the setup guide"). A link to a tool, a source
 * file, a picture or a place in the same README is not one.
 */
export function pointsToSteps(link: ReadmeLink): boolean {
	const local = localPathOf(link.url);
	if (local !== undefined) {
		return instructionPath.test(local) && !notInstructionFile.test(local);
	}
	const address = link.url.split(/[?#]/)[0] ?? "";
	return (
		(githubRepositoryPage.test(link.url) &&
			!notInstructionFile.test(address)) ||
		termsIn(link.text, stepsLinkWords).length > 0
	);
}

/** The links under a section, those of its subsections too, in the README's order. */
export function linksInSection(
	summary: ReadmeSummary,
	section: ReadmeSection,
): ReadmeLink[] {
	const start = summary.sections.indexOf(section);
	if (start === -1) return [];
	const headings = new Set([section.heading]);
	for (const next of summary.sections.slice(start + 1)) {
		if (next.level <= section.level) break;
		headings.add(next.heading);
	}
	return summary.links.filter(
		(link) => link.section !== undefined && headings.has(link.section),
	);
}

/** The first link in a section that sends the reader elsewhere for the steps. */
export const stepsPointer = (
	summary: ReadmeSummary,
	section: ReadmeSection,
): ReadmeLink | undefined =>
	linksInSection(summary, section).find(pointsToSteps);
