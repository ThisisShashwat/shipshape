import {
	addOnInstallLink,
	addOnRepositoryFile,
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
	const isAddOnRepository = tree?.entries.some((entry) =>
		addOnRepositoryFile.test(entry.path.toLowerCase()),
	);
	if (!isAddOnRepository) return undefined;
	const steps = summary.sections.find(
		(section) =>
			section.kinds.includes("setup") &&
			stepsOf(section) >= 2 &&
			!clonesIn(summary, section),
	);
	return steps === undefined
		? undefined
		: `the ${stepsOf(steps)} steps under "${steps.heading}", which install it from Home Assistant's add-on store`;
}
