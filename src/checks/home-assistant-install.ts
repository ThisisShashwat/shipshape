import {
	addOnInstallLink,
	addOnRepositoryFile,
	hacsFile,
	hacsInstallLink,
	hacsNames,
	integrationManifest,
} from "../catalogue/home-assistant.ts";
import { shellLanguages } from "../catalogue/readme-words.ts";
import { cloneFirst } from "../catalogue/self-hosted-words.ts";
import type { TreeFacts } from "../model/github.ts";
import type { ReadmeSection, ReadmeSummary } from "../model/readme.ts";
import { hasBulletSteps } from "./readme-howto.ts";

/** The steps a section lists, the way `README-SETUP` counts them: numbered items, or bullets under a heading that is about doing something (not one about requirements). */
const stepsOf = (section: ReadmeSection): number =>
	section.numberedItems > 1
		? section.numberedItems
		: hasBulletSteps(section)
			? section.bulletItems
			: 0;

/** Whether a code block of the section asks the reader to clone the code first. */
function clonesIn(summary: ReadmeSummary, section: ReadmeSection): boolean {
	return summary.codeBlocks
		.filter(
			(block) =>
				block.section === section.heading &&
				(block.lang === undefined || shellLanguages.includes(block.lang)),
		)
		.some((block) =>
			block.text
				.split(/\r?\n/)
				.some((line) => cloneFirst.test(line.trim().replace(/^\$\s*/, ""))),
		);
}

/** The first set-up section (or one that `alsoHeading` accepts) that lists two or more steps and has no code block that clones the code first. */
const installSteps = (
	summary: ReadmeSummary,
	alsoHeading: (section: ReadmeSection) => boolean = () => false,
): ReadmeSection | undefined =>
	summary.sections.find(
		(section) =>
			(section.kinds.includes("setup") || alsoHeading(section)) &&
			stepsOf(section) >= 2 &&
			!clonesIn(summary, section),
	);

const hasPath = (tree: TreeFacts | undefined, pattern: RegExp): boolean =>
	tree?.entries.some((entry) => pattern.test(entry.path.toLowerCase())) ??
	false;

/** Whether the repository is one for HACS (Home Assistant's community store): a `hacs.json` or an integration's folder at the top. */
export const isHacsRepository = (tree: TreeFacts | undefined): boolean =>
	hasPath(tree, hacsFile) || hasPath(tree, integrationManifest);

/**
 * How the README installs a Home Assistant add-on, in words for evidence, or `undefined`. An
 * add-on is installed from Home Assistant's own add-on store after adding its repository there:
 * close to one click, nothing to clone, and no command to give. So the link the documentation tells
 * an add-on's README to carry (it opens the dialog that adds the repository) counts, and in a
 * repository of add-ons so do two or more steps under a set-up heading that clone nothing.
 */
export function addOnInstall(
	tree: TreeFacts | undefined,
	summary: ReadmeSummary | undefined,
): string | undefined {
	if (summary === undefined) return undefined;
	if (summary.links.some(({ url }) => addOnInstallLink.test(url))) {
		return "the link that adds the repository in Home Assistant with one click";
	}
	if (!hasPath(tree, addOnRepositoryFile)) return undefined;
	const steps = installSteps(summary);
	return steps === undefined
		? undefined
		: `the ${stepsOf(steps)} steps under "${steps.heading}", which install it from Home Assistant's add-on store`;
}

/**
 * How the README installs an integration or a card through HACS (Home Assistant's community store,
 * the Marketplace since 2026.11), in words for evidence, or `undefined`. The store adds a
 * repository to the reader's Home Assistant and downloads it: close to one click, nothing to clone,
 * no command to give. So the link the documentation recommends a README to carry counts, and in a
 * repository for the store so do two or more steps that clone nothing under a set-up heading or
 * under a heading that names the store (in any language: "Instalacja (HACS)"), when the README
 * names the store. Steps that only copy a folder by hand, under a heading that names neither, are not it.
 */
export function hacsInstall(
	tree: TreeFacts | undefined,
	summary: ReadmeSummary | undefined,
	text: string,
): string | undefined {
	if (summary === undefined) return undefined;
	if (summary.links.some(({ url }) => hacsInstallLink.test(url))) {
		return "the link that adds the repository in HACS (the Marketplace) with one click";
	}
	if (!isHacsRepository(tree) || !hacsNames.test(text)) return undefined;
	const steps = installSteps(summary, (section) =>
		hacsNames.test(section.heading),
	);
	return steps === undefined
		? undefined
		: `the ${stepsOf(steps)} steps under "${steps.heading}", which install it through HACS (the Marketplace)`;
}
