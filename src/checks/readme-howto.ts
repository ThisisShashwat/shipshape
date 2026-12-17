import { mentionsAddress } from "../analyse/address.ts";
import { declaredPackages, runtimePackages } from "../analyse/dependencies.ts";
import { isHacsRepository } from "../analyse/home-assistant.ts";
import {
	findDependencyLines,
	findSetupCommands,
	namedCommands,
	usageExamples,
} from "../analyse/readme-commands.ts";
import {
	noInstallSentence,
	opensPageSentence,
} from "../analyse/readme-no-install.ts";
import {
	docsSetupPointer,
	downloadPointer,
	isDocsHeading,
	stepsPointer,
	usagePointer,
} from "../analyse/readme-pointers.ts";
import { statedTechnology } from "../analyse/readme-tech.ts";
import { ownReleaseFile } from "../analyse/release-link.ts";
import { isStaticPage } from "../analyse/static-page.ts";
import { hasSymbol, namesAsWritten, termsIn } from "../analyse/words.ts";
import { configurationHeading } from "../catalogue/home-assistant.ts";
import {
	ambiguousLanguages,
	languageAliases,
} from "../catalogue/readme-words.ts";
import {
	downloadedTypes,
	hostedTypes,
	listedTypes,
	localSetupTypes,
} from "../catalogue/type-groups.ts";
import { installerFile } from "../catalogue/type-signals.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { ProjectType } from "../model/project-type.ts";
import type {
	ReadmeCodeBlock,
	ReadmeLink,
	ReadmeSection,
	ReadmeSummary,
} from "../model/readme.ts";
import type { Check } from "./context.ts";
import { unreadableLanguage } from "./readme-language.ts";
import { isStarterText, readReadme } from "./readme-read.ts";
import { counted } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

const shownHeadings = 12;

function headingsEvidence(sections: readonly ReadmeSection[]): Evidence {
	const headings = sections.map((section) => section.heading);
	const shown = headings.slice(0, shownHeadings).join("; ");
	return {
		label: "Headings in the README",
		value:
			headings.length === 0
				? "none"
				: headings.length > shownHeadings
					? `${shown}; and ${headings.length - shownHeadings} more`
					: shown,
	};
}

/** A heading about what to have, not what to do: the bullets under it are requirements, not steps. */
export const requirementsHeading =
	/\b(requirements?|prerequisites?|dependencies|supported|platforms?|compatib\w*)\b/i;

/** Two or more bullet items under a heading that is about doing something: steps written as a list. */
export const hasBulletSteps = (section: ReadmeSection): boolean =>
	section.bulletItems > 1 && !requirementsHeading.test(section.heading);

/**
 * A table under a heading that is about doing something, with a header row and at least two rows:
 * the steps written as a table, one row for each browser or system ("Chrome | Open the extensions
 * page, ..."). As with bullets, a table under a heading about requirements says what to have.
 */
const hasTableSteps = (section: ReadmeSection): boolean =>
	section.tableRows > 2 && !requirementsHeading.test(section.heading);

/**
 * A paragraph or more that say what to do with files, under a heading that is about doing something:
 * the steps of a library installed by copying its folder, written as a sentence ("download the zip,
 * paste the folder into libraries"), since there is no command to show.
 */
const hasInstallSentences = (section: ReadmeSection): boolean =>
	section.installSentences > 0 && !requirementsHeading.test(section.heading);

/** Does a section of the README show how to set the project up: code, numbered steps, bullet steps, a table of steps or a sentence about files? */
const showsSetup = (section: ReadmeSection): boolean =>
	section.kinds.includes("setup") &&
	(section.codeBlocks > 0 ||
		section.numberedItems > 1 ||
		hasBulletSteps(section) ||
		hasTableSteps(section) ||
		hasInstallSentences(section));

/** What a section holds, for a summary: "2 code blocks and 3 numbered steps". */
function contents(section: ReadmeSection): string {
	const parts = [
		...(section.codeBlocks > 0
			? [counted(section.codeBlocks, "code block")]
			: []),
		...(section.numberedItems > 1
			? [counted(section.numberedItems, "numbered step")]
			: []),
		...(section.numberedItems <= 1 && hasBulletSteps(section)
			? [counted(section.bulletItems, "bullet step")]
			: []),
		...(hasTableSteps(section)
			? [counted(section.tableRows - 1, "table row")]
			: []),
		...(hasInstallSentences(section)
			? [counted(section.installSentences, "install sentence")]
			: []),
	];
	return parts.length > 0
		? parts.join(" and ")
		: counted(section.words, "word");
}

/**
 * The parts of a README that speak for this project. A README that is a starter's unchanged text
 * has none: its "Installation" and "npm start" are the starter's, so the rules that look for a
 * section or a command do not count them.
 */
function ownParts(summary: ReadmeSummary) {
	const starter = isStarterText(summary.template)
		? summary.template?.name
		: undefined;
	return {
		starter,
		sections: starter === undefined ? summary.sections : [],
		codeBlocks: starter === undefined ? summary.codeBlocks : [],
		runCommands: starter === undefined ? summary.runCommands : [],
		inline:
			starter === undefined ? summary.inlineCommands : { setup: [], run: [] },
	};
}

/**
 * The types among the chosen ones that cannot be tried without setting something up. A game for
 * download is not one (see `localSetupTypes`), so a game that is also a web game is tried by
 * opening its link, and what its download needs is asked by GAME-HOWTO and INSTALL-STEPS.
 */
function needingLocalSetup(types: readonly ProjectType[]): ProjectType[] {
	return types.filter((type) => localSetupTypes.includes(type));
}

/**
 * How a README that links to the Playable URL has explained the set-up and use, if it has: the
 * project is tried by opening the link (some type opens by link and none needs local setup), or is
 * a mod or plugin installed from the listing page the link names.
 */
function opensByLink(
	facts: Facts,
	text: string,
): "link" | "listing" | undefined {
	if (!mentionsAddress(text, facts.submission.playableUrl)) return undefined;
	const types = facts.types.chosen;
	if (
		types.some((type) => hostedTypes.includes(type)) &&
		needingLocalSetup(types).length === 0
	) {
		return "link";
	}
	const listed =
		types.length > 0 &&
		types.every((type) => listedTypes.includes(type)) &&
		facts.playableLink.kind === "store";
	return listed ? "listing" : undefined;
}

const linkedOutcome = (
	how: "link" | "listing",
	link: { url: string; source: Evidence["source"] },
): Outcome => ({
	kind: "met",
	summary:
		how === "link"
			? "This project is tried by opening a link, and the README links to it."
			: "This project is installed from its listing page, and the README links to it.",
	evidence: [
		{ label: "Playable URL", value: "linked from the README", ...link },
	],
});

type Sent = { section: ReadmeSection; link: ReadmeLink };

/** Where a section may send the reader instead of showing the steps, and what to say about it. */
type Pointer = {
	find: (
		summary: ReadmeSummary,
		section: ReadmeSection,
	) => ReadmeLink | undefined;
	label: string;
	/** "for ...": what the link is for. */
	for: string;
	/** What the section shows none of. */
	shows: string;
	/** What a reviewer should not have to leave the README to see. */
	toSee: string;
};

const setupPointer: Pointer = {
	find: stepsPointer,
	label: "Link to the steps",
	for: "the set-up steps",
	shows: "none of them",
	toSee: "how to set the project up",
};

/** The set-up steps pointed to from a documentation section, when no set-up section of the README does. */
const docsSetupLink: Pointer = { ...setupPointer, find: docsSetupPointer };

const usageLink: Pointer = {
	find: usagePointer,
	label: "Link to the usage",
	for: "how to use the project",
	shows: "no command that starts it",
	toSee: "how the project is used",
};

/** The first of these sections whose steps are a link to a file or a page, not shown in the README. */
function sentElsewhere(
	summary: ReadmeSummary,
	sections: readonly ReadmeSection[],
	pointer: Pointer,
): Sent | undefined {
	for (const section of sections) {
		const link = pointer.find(summary, section);
		if (link !== undefined) return { section, link };
	}
	return undefined;
}

/** The steps are in another file: more than nothing, less than showing them, so a warning for every type. */
const sentOutcome = (
	{ section, link }: Sent,
	pointer: Pointer,
	readmeLink: { url: string; source: Evidence["source"] },
): Outcome => ({
	kind: "borderline",
	summary: `The section "${section.heading}" sends the reader to ${link.text === "" ? link.url : `"${link.text}"`} for ${pointer.for} and shows ${pointer.shows}. Add the main commands here too, so a reviewer does not have to leave the README to see ${pointer.toSee}.`,
	evidence: [
		{
			label: pointer.label,
			value: link.text === "" ? link.url : `${link.text} (${link.url})`,
			...readmeLink,
		},
		{ label: "Section", value: section.heading },
		{ label: "Holds", value: contents(section) },
	],
});

/** A link to a download and the section it sits in, when it sits in one of its own. */
type Download = { link: ReadmeLink; section?: ReadmeSection };

/**
 * The README's link to an installer file of the project's own releases, wherever it sits: a
 * "Download for Windows" button in the opening, or a section named for the packages. The title's
 * section is the whole README, so it is not named as the place.
 */
function ownInstallerLink(
	facts: Facts,
	summary: ReadmeSummary,
): Download | undefined {
	const fullName = facts.repo?.ok ? facts.repo.value.fullName : undefined;
	if (fullName === undefined) return undefined;
	const link = summary.links.find(({ url }) =>
		installerFile.test(ownReleaseFile(url, fullName) ?? ""),
	);
	if (link === undefined) return undefined;
	const section = summary.sections.find(
		({ heading, level }) => level > 1 && heading === link.section,
	);
	return section === undefined ? { link } : { link, section };
}

/**
 * The first link to a download (a releases page, a store page, an installer file) under a set-up
 * heading, for a project that people get by downloading it: its type is one of `downloadedTypes`,
 * and none of the types that need local setup is another kind (a desktop app that is also a command
 * line tool needs its commands shown). Failing that, a link to an installer of its own releases
 * anywhere in the README.
 */
function downloadLinkOf(
	facts: Facts,
	summary: ReadmeSummary,
	sections: readonly ReadmeSection[],
): Download | undefined {
	const { chosen } = facts.types;
	const downloaded =
		chosen.some((type) => downloadedTypes.includes(type)) &&
		needingLocalSetup(chosen).every((type) => downloadedTypes.includes(type));
	if (!downloaded) return undefined;
	for (const section of sections) {
		const link = downloadPointer(summary, section);
		if (link !== undefined) return { section, link };
	}
	return ownInstallerLink(facts, summary);
}

const linkName = (link: ReadmeLink): string =>
	link.text === "" ? link.url : `"${link.text}"`;

const downloadEvidence = (
	{ section, link }: Download,
	readmeLink: { url: string; source: Evidence["source"] },
): Evidence[] => [
	{
		label: "Link to the download",
		value: link.text === "" ? link.url : `${link.text} (${link.url})`,
		...readmeLink,
	},
	...(section === undefined
		? []
		: [
				{ label: "Section", value: section.heading },
				{ label: "Holds", value: contents(section) },
			]),
];

const gameNote =
	" For a game, the guidelines also accept this on the page where the game is hosted (itch.io, say), if it is easy to find there.";

/** A missing explanation is a failure for a project that needs local setup, and a warning for the rest. */
function missing(facts: Facts, summary: string, evidence: Evidence[]): Outcome {
	const { chosen } = facts.types;
	if (needingLocalSetup(chosen).length > 0) {
		return { kind: "notMet", summary, evidence };
	}
	const note = chosen.includes("game-download") ? gameNote : "";
	return { kind: "borderline", summary: `${summary}${note}`, evidence };
}

export const readmeSetup: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { summary, text } = read.readme;
	const own = ownParts(summary);
	const readmeLink = { url: read.source.url, source: read.source };
	const section = own.sections.find(showsSetup);
	if (section !== undefined) {
		return {
			kind: "met",
			summary: `The section "${section.heading}" explains the setup (${contents(section)}).`,
			evidence: [
				{ label: "Section", value: section.heading, ...readmeLink },
				{ label: "Holds", value: contents(section) },
			],
		};
	}
	const commands = findSetupCommands(own.codeBlocks);
	if (commands.length > 0) {
		return {
			kind: "met",
			summary: `A code block gives set-up commands (${commands[0]}), though no section is named for setup.`,
			evidence: [
				{ label: "Set-up commands", value: commands.join("\n"), ...readmeLink },
			],
		};
	}
	const dependencies = findDependencyLines(own.codeBlocks);
	if (dependencies.length > 0) {
		return {
			kind: "met",
			summary: `A code block adds the project as a dependency (${dependencies[0]}), which is how a library is set up, though no section is named for setup.`,
			evidence: [
				{
					label: "Dependency declaration",
					value: dependencies.join("\n"),
					...readmeLink,
				},
			],
		};
	}
	if (own.inline.setup.length > 0) {
		return {
			kind: "met",
			summary: `The README gives set-up commands in its text (${own.inline.setup[0]}), though no code block or section shows them.`,
			evidence: [
				{
					label: "Set-up commands in the text",
					value: own.inline.setup.join("\n"),
					...readmeLink,
				},
			],
		};
	}
	// A tool run from its own files has no set-up to show when its README says nothing is installed.
	const nothing = noInstallSentence(text);
	if (nothing !== undefined && own.runCommands.length > 0) {
		return {
			kind: "met",
			summary: `The README says nothing has to be installed ("${nothing}") and shows how to start the project (${own.runCommands[0]}).`,
			evidence: [
				{ label: "Set-up", value: nothing, ...readmeLink },
				{ label: "Run commands", value: own.runCommands.join("\n") },
			],
		};
	}
	// A page that runs from its own files has nothing to set up: it is opened.
	const opens = opensPageSentence(text);
	if (opens !== undefined && facts.tree?.ok && isStaticPage(facts.tree.value)) {
		return {
			kind: "met",
			summary: `The project is a page that opens from its own files (an index.html and no package to install), and the README says to open it ("${opens}"), so there is no set-up to show.`,
			evidence: [
				{ label: "How it is started", value: opens, ...readmeLink },
				{
					label: "Files",
					value: "an index.html at the top, no package manifest",
					url: facts.tree.source.url,
					source: facts.tree.source,
				},
			],
		};
	}
	const how = opensByLink(facts, text);
	if (how) return linkedOutcome(how, readmeLink);
	const setupSections = own.sections.filter((found) =>
		found.kinds.includes("setup"),
	);
	const download = downloadLinkOf(facts, summary, setupSections);
	if (download !== undefined) {
		return {
			kind: "met",
			summary: `${download.section === undefined ? "The README" : `The section "${download.section.heading}"`} links to the download (${linkName(download.link)}), which is how this project is set up.`,
			evidence: downloadEvidence(download, readmeLink),
		};
	}
	const sent = sentElsewhere(summary, setupSections, setupPointer);
	if (sent !== undefined) return sentOutcome(sent, setupPointer, readmeLink);
	// No set-up section sends the reader on, but a documentation section may: its installation page.
	const documented = sentElsewhere(summary, own.sections, docsSetupLink);
	if (documented !== undefined) {
		return sentOutcome(documented, docsSetupLink, readmeLink);
	}
	// The steps belong under the section about doing something, not under the list of what to have.
	const heading =
		setupSections.find((found) => !requirementsHeading.test(found.heading)) ??
		setupSections[0];
	const why =
		own.starter !== undefined
			? `The README is the text that came with ${own.starter}: its set-up steps are the starter's, not this project's.`
			: heading
				? `The section "${heading.heading}" has no commands or numbered steps, so it does not show how to set the project up.`
				: "The README does not explain how to set the project up: it has no installation or getting started section and no set-up commands.";
	const evidence = [{ ...headingsEvidence(summary.sections), ...readmeLink }];
	return (
		unreadableLanguage(
			summary.language,
			"a set-up section (installation, getting started) with commands or steps, or a set-up command",
			readmeLink,
			evidence,
		) ?? missing(facts, why, evidence)
	);
};

/** What the project is called, for finding its own command: the repository's name, the README's title and the title's first word. */
function projectNames(facts: Facts, summary: ReadmeSummary): string[] {
	const repo = facts.repo?.ok ? [facts.repo.value.name] : [];
	const title = summary.title ?? "";
	return [...repo, title, title.split(/\s+/)[0] ?? ""];
}

/** A library is used by writing code, so code examples are its usage. */
const isLibrary = (facts: Facts): boolean =>
	facts.types.chosen.includes("library");

/** The languages of some code blocks, each once, as written: "ruby, js". */
const languagesOf = (blocks: readonly { lang?: string }[]): string =>
	[...new Set(blocks.map((block) => block.lang?.toLowerCase()))].join(", ");

/** In a repository for HACS, the section that says how the integration or card is configured in Home Assistant: its usage. */
const configurationSection = (
	facts: Facts,
	sections: readonly ReadmeSection[],
): ReadmeSection | undefined =>
	isHacsRepository(facts.tree?.ok ? facts.tree.value : undefined)
		? sections.find(
				(found) =>
					configurationHeading.test(found.heading) &&
					(found.words > 0 || found.codeBlocks > 0),
			)
		: undefined;

export const readmeRun: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { summary, text } = read.readme;
	const own = ownParts(summary);
	const readmeLink = { url: read.source.url, source: read.source };
	if (own.runCommands.length > 0) {
		return {
			kind: "met",
			summary: `The README shows how to start the project (${own.runCommands[0]}).`,
			evidence: [
				{
					label: "Run commands",
					value: own.runCommands.join("\n"),
					...readmeLink,
				},
			],
		};
	}
	const named = namedCommands(own.codeBlocks, projectNames(facts, summary));
	if (named.length > 0) {
		return {
			kind: "met",
			summary: `The README shows the project run by its own name (${named[0]}).`,
			evidence: [
				{
					label: "Commands named after the project",
					value: named.join("\n"),
					...readmeLink,
				},
			],
		};
	}
	const section = own.sections.find(
		(found) =>
			found.kinds.includes("run") && (found.words > 0 || found.codeBlocks > 0),
	);
	if (section !== undefined) {
		return {
			kind: "met",
			summary: `The section "${section.heading}" explains how to use the project.`,
			evidence: [
				{ label: "Section", value: section.heading, ...readmeLink },
				{ label: "Holds", value: contents(section) },
			],
		};
	}
	const configured = configurationSection(facts, own.sections);
	if (configured !== undefined) {
		return {
			kind: "met",
			summary: `The section "${configured.heading}" explains how to set the integration up in Home Assistant, which is how it is used: there is no command to run.`,
			evidence: [
				{ label: "Section", value: configured.heading, ...readmeLink },
				{ label: "Holds", value: contents(configured) },
			],
		};
	}
	if (own.inline.run.length > 0) {
		return {
			kind: "met",
			summary: `The README gives a command that starts the project in its text (${own.inline.run[0]}), though no code block or section shows it.`,
			evidence: [
				{
					label: "Run commands in the text",
					value: own.inline.run.join("\n"),
					...readmeLink,
				},
			],
		};
	}
	// The set-up steps themselves end in starting it ("Install X and start it"): the run is shown there.
	const started = own.sections.find(
		(found) => found.kinds.includes("setup") && found.startStep !== undefined,
	);
	if (started?.startStep !== undefined) {
		return {
			kind: "met",
			summary: `The set-up steps in "${started.heading}" include starting the project ("${started.startStep}").`,
			evidence: [
				{
					label: "Step that starts the project",
					value: started.startStep,
					...readmeLink,
				},
				{ label: "Section", value: started.heading },
			],
		};
	}
	const examples = isLibrary(facts) ? usageExamples(own.codeBlocks) : [];
	if (examples.length > 0) {
		return {
			kind: "met",
			summary: `The README shows the library in use: ${counted(examples.length, "code example")} (${languagesOf(examples)}).`,
			evidence: [
				{
					label: "Code examples",
					value: `${counted(examples.length, "block")} in ${languagesOf(examples)}`,
					...readmeLink,
				},
			],
		};
	}
	const how = opensByLink(facts, text);
	if (how) return linkedOutcome(how, readmeLink);
	// A usage or documentation section that holds only a link to the usage.
	const usageSections = own.sections.filter(
		(found) => found.kinds.includes("run") || isDocsHeading(found.heading),
	);
	const sent = sentElsewhere(summary, usageSections, usageLink);
	if (sent !== undefined) return sentOutcome(sent, usageLink, readmeLink);
	const download = downloadLinkOf(
		facts,
		summary,
		own.sections.filter((found) => found.kinds.includes("setup")),
	);
	const evidence = [{ ...headingsEvidence(summary.sections), ...readmeLink }];
	// "No usage section" is a reading of English headings: a README in another language is asked about, download link or not.
	const unread = unreadableLanguage(
		summary.language,
		"a usage section (usage, how to run, controls), or a command that starts the project",
		readmeLink,
		evidence,
	);
	if (download !== undefined) {
		return (
			unread ?? {
				kind: "borderline",
				summary: `The README links to the download (${linkName(download.link)}) but shows no command that starts the project and has no usage section. A line on how to open it, and what to do first, would help a reviewer.`,
				evidence: downloadEvidence(download, readmeLink),
			}
		);
	}
	return (
		unread ??
		missing(
			facts,
			own.starter !== undefined
				? `The README is the text that came with ${own.starter}: its usage steps are the starter's, not this project's.`
				: "The README does not say how to run or use the project: no usage section, no command that starts it and no link to the live version.",
			evidence,
		)
	);
};

type TechNames = {
	names: string[];
	label: string;
	/** How many of `names` a README has to use: one when the project has one name, or only names that are ordinary words, else two. */
	required: number;
	/** The one name a README is told it never uses: the only plain name, or the only name. Absent when there is no one to quote. */
	lead?: string;
};

/** The languages and packages of the project that a README could name, each once whatever its case. */
function techNames(facts: Facts): TechNames | Outcome {
	const languages = gathered(facts.languages, "The languages");
	const files = gathered(facts.files, "The package files");
	if (!languages.ok && !files.ok) return unreadable("The languages", languages);
	// A language whose name is an ordinary word is one to name only when there are forms of it that are not (`languageAliases`).
	const named = languages.ok
		? Object.keys(languages.value).filter((name) => {
				const key = name.toLowerCase();
				return (
					!ambiguousLanguages.includes(key) ||
					Object.hasOwn(languageAliases, key)
				);
			})
		: [];
	const packages = files.ok ? declaredPackages(files.value) : [];
	const runtime = files.ok ? runtimePackages(files.value) : [];
	const once = (list: readonly string[]) => {
		const seen = new Set<string>();
		return list.filter((name) => {
			const key = name.toLowerCase();
			if (seen.has(key)) return false;
			seen.add(key);
			return true;
		});
	};
	// Every package the project lists is a name a README may use to say what it is made with...
	const names = once([...named, ...packages]);
	// ...but the bar is set by what it runs with: a tool that only builds or checks it (`husky`,
	// `prettier`) is no reason to ask a README for a second name. A project that lists only such tools
	// is judged by what it lists.
	const barNames = once([...named, ...runtime]);
	const counted = barNames.length > 0 ? barNames : names;
	// A name that is an ordinary word helps a README that uses it in a form that is not, and never raises the bar.
	const plain = counted.filter(
		(name) => !ambiguousLanguages.includes(name.toLowerCase()),
	);
	const lead =
		plain.length === 1 ? plain[0] : names.length === 1 ? names[0] : undefined;
	return {
		names,
		label: languages.ok ? "languages and packages" : "packages",
		required: names.length > 0 && plain.length < 2 ? 1 : 2,
		...(lead === undefined ? {} : { lead }),
	};
}

/**
 * The names among `names` that the README uses: the name itself (unless it is an ordinary word:
 * "go to the settings"; a name with a symbol, "C++", is looked for as written, since without its
 * symbol it is the letter C), a name the language goes by (".NET" for C#, "go install" for Go) or
 * the label of a code block (`csharp`), each as written in the list.
 */
function namesUsed(
	text: string,
	blocks: readonly ReadmeCodeBlock[],
	names: readonly string[],
): string[] {
	const labels = new Set(blocks.map((block) => block.lang?.toLowerCase()));
	return names.filter((name) => {
		const key = name.toLowerCase();
		const alias = languageAliases[key];
		const symbol = hasSymbol(name);
		const bare = ambiguousLanguages.includes(key) || symbol ? [] : [name];
		return (
			(symbol && namesAsWritten(text, name)) ||
			termsIn(text, [...bare, ...(alias?.words ?? [])]).length > 0 ||
			(alias?.labels.some((label) => labels.has(label)) ?? false)
		);
	});
}

/**
 * The names a sentence may use for the project's technology: its languages and packages, and the
 * words a language goes by (`languageAliases`), so "It uses sveltekit and nodejs" names Svelte.
 */
function statedNames(names: readonly string[]): string[] {
	return [
		...names,
		...names.flatMap(
			(name) => languageAliases[name.toLowerCase()]?.words ?? [],
		),
	];
}

const readmeTech: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { summary, text } = read.readme;
	const own = ownParts(summary);
	const readmeLink = { url: read.source.url, source: read.source };
	if (own.starter !== undefined) {
		return {
			kind: "notMet",
			summary: `The README is the text that came with ${own.starter}, which says nothing about what this project is made with.`,
			evidence: [
				{ label: "Closest starter", value: own.starter, ...readmeLink },
			],
		};
	}
	const section = own.sections.find(
		(found) =>
			found.kinds.includes("tech") && (found.words > 0 || found.codeBlocks > 0),
	);
	if (section !== undefined) {
		return {
			kind: "met",
			summary: `The section "${section.heading}" names the technology.`,
			evidence: [{ label: "Section", value: section.heading, ...readmeLink }],
		};
	}
	const known = techNames(facts);
	if ("kind" in known) return known;
	const mentioned = namesUsed(text, own.codeBlocks, known.names);
	const evidence: Evidence[] = [
		{
			label: `The project's ${known.label} the README mentions`,
			value: mentioned.length > 0 ? mentioned.join(", ") : "none",
			...readmeLink,
		},
	];
	// A project with exactly one language or package to name has named it once it says it.
	if (mentioned.length >= known.required) {
		return {
			kind: "met",
			summary: `The README names the technology: ${mentioned.slice(0, 4).join(", ")}.`,
			evidence,
		};
	}
	// Tools the repository does not list (a framework, a hosted service) named in a sentence.
	const stated = statedTechnology(text, statedNames(known.names));
	if (stated !== undefined) {
		return {
			kind: "met",
			summary: `The README says what the project is made with: "${stated}".`,
			evidence: [...evidence, { label: "The README says", value: stated }],
		};
	}
	return (
		unreadableLanguage(
			summary.language,
			"a 'Built with' section, a sentence that says what it is built with, or two of the project's languages and packages named",
			readmeLink,
			evidence,
		) ?? {
			kind: "notMet",
			summary: `The README does not say what the project is made with: no 'Built with' section, no sentence that says what it is built with, and ${
				known.required === 2
					? "fewer than two of its languages or packages are named"
					: known.lead !== undefined
						? `it never names ${known.lead}`
						: "it names none of its languages or packages"
			}.`,
			evidence,
		}
	);
};

export const readmeHowtoChecks: Record<string, Check> = {
	"README-SETUP": readmeSetup,
	"README-RUN": readmeRun,
	"README-TECH": readmeTech,
};
