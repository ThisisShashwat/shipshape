import {
	isAddOnRepository,
	isHacsRepository,
} from "../analyse/home-assistant.ts";
import {
	addOnInstallLink,
	addOnStoreWords,
	addRepositoryHeading,
	hacsInstallLink,
	hacsNames,
} from "../catalogue/home-assistant.ts";
import { shellLanguages } from "../catalogue/readme-words.ts";
import { cloneFirst } from "../catalogue/self-hosted-words.ts";
import type { TreeFacts } from "../model/github.ts";
import type { ReadmeSection, ReadmeSummary } from "../model/readme.ts";
import { hasBulletSteps, requirementsHeading } from "./readme-howto.ts";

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
 * The first set-up section (or one that `alsoHeading` accepts) that lists two or more steps and has no
 * code block that clones the code first, preferring one that is not about requirements ("Installation"
 * over a "Prerequisites" list that comes before it), as `README-SETUP` does for its evidence.
 */
const installSteps = (
	summary: ReadmeSummary,
	alsoHeading: (section: ReadmeSection) => boolean = () => false,
	enough: (section: ReadmeSection) => boolean = (section) =>
		stepsOf(section) >= 2,
): ReadmeSection | undefined => {
	const found = summary.sections.filter(
		(section) =>
			(section.kinds.includes("setup") || alsoHeading(section)) &&
			enough(section) &&
			!clonesIn(summary, section),
	);
	return (
		found.find((section) => !requirementsHeading.test(section.heading)) ??
		found[0]
	);
};

/**
 * How the README installs a Home Assistant add-on, in words for evidence, or `undefined`. An
 * add-on is installed from Home Assistant's own add-on store after adding its repository there:
 * close to one click, nothing to clone, and no command to give. So the link the documentation tells
 * an add-on's README to carry (it opens the dialog that adds the repository) counts, and in a
 * repository of add-ons so do two or more steps under a set-up heading that clone nothing, and so
 * does a set-up section (or one about adding the repository) in a README that names the add-on
 * store: "Add the repository under Settings > Add-ons > Add-on store, then install it" is the
 * install written as a sentence (4 of 46 saved add-ons told so had no numbered steps).
 */
export function addOnInstall(
	tree: TreeFacts | undefined,
	summary: ReadmeSummary | undefined,
	text: string,
): string | undefined {
	if (summary === undefined) return undefined;
	if (summary.links.some(({ url }) => addOnInstallLink.test(url))) {
		return "the link that adds the repository in Home Assistant with one click";
	}
	if (!isAddOnRepository(tree)) return undefined;
	const steps = installSteps(summary);
	if (steps !== undefined) {
		return `the ${stepsOf(steps)} steps under "${steps.heading}", which install it from Home Assistant's add-on store`;
	}
	const section = addOnStoreWords.test(text)
		? installSteps(
				summary,
				(found) => addRepositoryHeading.test(found.heading),
				() => true,
			)
		: undefined;
	return section === undefined
		? undefined
		: `the section "${section.heading}", which says to add the repository in Home Assistant's add-on store`;
}

/**
 * How the README installs an integration or a card through HACS (Home Assistant's community store,
 * the Marketplace since 2026.11), in words for evidence, or `undefined`. The store adds a
 * repository to the reader's Home Assistant and downloads it: close to one click, nothing to clone,
 * no command to give. So the link the documentation recommends a README to carry counts, and in a
 * repository for the store so do two or more steps that clone nothing under a set-up heading or
 * under a heading that names the store (in any language: "Instalacja (HACS)"), when the README
 * names the store, and so does one sentence under such a heading that names the store and says to
 * install ("Open Settings > Marketplace, search for the card and install it": 3 of 71 saved
 * READMEs). Steps that only copy a folder by hand, under a heading that names neither, are not it,
 * and neither is a sentence in a requirements section ("install HACS first").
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
	const namesStore = (section: ReadmeSection) =>
		hacsNames.test(section.heading);
	const steps = installSteps(summary, namesStore);
	if (steps !== undefined) {
		return `the ${stepsOf(steps)} steps under "${steps.heading}", which install it through HACS (the Marketplace)`;
	}
	const sentence = installSteps(
		summary,
		namesStore,
		(section) =>
			section.storeInstalls > 0 && !requirementsHeading.test(section.heading),
	);
	return sentence === undefined
		? undefined
		: `the section "${sentence.heading}", which says in a sentence to install it through HACS (the Marketplace)`;
}
