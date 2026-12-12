import {
	githubRepositoryPage,
	instructionPath,
	notInstructionFile,
	quickstartHeadingWords,
	stepsLinkWords,
} from "../catalogue/readme-words.ts";
import type {
	ReadmeLink,
	ReadmeSection,
	ReadmeSummary,
} from "../model/readme.ts";
import { classifyUrl } from "./classify.ts";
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

/** A heading about the project's documentation or quick start: "Documentation", "Docs", "User guide", "Wiki", "Quickstart". */
export const isDocsHeading = (heading: string): boolean =>
	termsIn(heading, stepsLinkWords).length > 0 ||
	termsIn(heading, quickstartHeadingWords).length > 0;

/**
 * Whether a link under a usage or documentation heading sends the reader to the usage. The heading
 * says what the link is for, so its words need not (`py.contrails.org`): any link with words or an
 * address of its own to a page of its own counts, and one that sends the reader to written
 * instructions anywhere does. A picture or badge (a link with no words), a place in the same README
 * and an email address do not, nor does the license or the changelog.
 */
export function pointsToUsage(link: ReadmeLink): boolean {
	if (pointsToSteps(link)) return true;
	const address = link.url.split(/[?#]/)[0] ?? "";
	return (
		link.text !== "" &&
		/^https?:\/\//i.test(link.url) &&
		!notInstructionFile.test(address)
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

/** A file people download and run or open: an installer, a disk image, an app package, an archive. */
const downloadFile =
	/\.(exe|msi|dmg|pkg|deb|rpm|appimage|apk|ipa|zip|7z|tgz|tar\.gz)$/i;

/** Whether a link is to a download: a releases page, a store or listing page, or a file people run. */
export function isDownloadLink(link: ReadmeLink): boolean {
	const address = link.url.split(/[?#]/)[0] ?? "";
	if (downloadFile.test(address)) return true;
	const { kind } = classifyUrl(link.url);
	return kind === "release" || kind === "store";
}

/** The first link in a section that is a download. */
export const downloadPointer = (
	summary: ReadmeSummary,
	section: ReadmeSection,
): ReadmeLink | undefined =>
	linksInSection(summary, section).find(isDownloadLink);

/** The first link in a section that sends the reader elsewhere for the steps. */
export const stepsPointer = (
	summary: ReadmeSummary,
	section: ReadmeSection,
): ReadmeLink | undefined =>
	linksInSection(summary, section).find(pointsToSteps);

/** Words of a link's text or address that make it a page about getting the project running. */
const installationLink = /install|set-?up|getting[- ]started|quick[- ]?start/i;

/**
 * The link in a documentation section that sends the reader to the set-up steps, when the README
 * has no section of its own for them: the first link worded as installation, then the first
 * addressed as installation, and failing that the first link to written instructions. A section that is not about documentation
 * has none (a link in "Contributing" says nothing about setting the project up).
 */
export function docsSetupPointer(
	summary: ReadmeSummary,
	section: ReadmeSection,
): ReadmeLink | undefined {
	if (!isDocsHeading(section.heading)) return undefined;
	const steps = linksInSection(summary, section).filter(pointsToSteps);
	return (
		steps.find((link) => installationLink.test(link.text)) ??
		steps.find((link) => installationLink.test(link.url)) ??
		steps[0]
	);
}

/**
 * The link in a section that sends the reader elsewhere for how to use the project: the first one
 * worded as instructions or pointing at a text page, and failing that, in a section whose heading is
 * about usage or documentation, the first link to a page of its own. A quick start or getting
 * started section needs the first kind: its other links may be downloads or tools.
 */
export function usagePointer(
	summary: ReadmeSummary,
	section: ReadmeSection,
): ReadmeLink | undefined {
	const links = linksInSection(summary, section);
	const aboutUsage =
		section.kinds.includes("run") ||
		termsIn(section.heading, stepsLinkWords).length > 0;
	return (
		links.find(pointsToSteps) ??
		(aboutUsage ? links.find(pointsToUsage) : undefined)
	);
}
