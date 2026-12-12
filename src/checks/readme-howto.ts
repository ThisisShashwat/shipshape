import { mentionsAddress } from "../analyse/address.ts";
import { declaredPackages } from "../analyse/dependencies.ts";
import { findSetupCommands } from "../analyse/readme-commands.ts";
import { termsIn } from "../analyse/words.ts";
import { ambiguousLanguages } from "../catalogue/readme-words.ts";
import { hostedTypes, localSetupTypes } from "../catalogue/type-groups.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { ReadmeSection } from "../model/readme.ts";
import type { Check } from "./context.ts";
import { readReadme } from "./readme-read.ts";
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

/** What a section holds, for a summary: "2 code blocks and 3 numbered steps". */
function contents(section: ReadmeSection): string {
	const parts = [
		...(section.codeBlocks > 0
			? [counted(section.codeBlocks, "code block")]
			: []),
		...(section.numberedItems > 1
			? [counted(section.numberedItems, "numbered step")]
			: []),
	];
	return parts.length > 0
		? parts.join(" and ")
		: counted(section.words, "word");
}

/**
 * Whether the project is tried by opening a link, so a README that links to the Playable URL has
 * explained how to use it: some type opens by link and none needs local setup.
 */
function opensByLink(facts: Facts, text: string): boolean {
	const types = facts.types.chosen;
	return (
		types.some((type) => hostedTypes.includes(type)) &&
		!types.some((type) => localSetupTypes.includes(type)) &&
		mentionsAddress(text, facts.submission.playableUrl)
	);
}

/** A missing explanation is a failure for a project that needs local setup, and a warning for the rest. */
function missing(facts: Facts, summary: string, evidence: Evidence[]): Outcome {
	const local = facts.types.chosen.some((type) =>
		localSetupTypes.includes(type),
	);
	return { kind: local ? "notMet" : "borderline", summary, evidence };
}

export const readmeSetup: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { summary, text } = read.readme;
	const readmeLink = { url: read.source.url, source: read.source };
	const section = summary.sections.find(
		(found) =>
			found.kinds.includes("setup") &&
			(found.codeBlocks > 0 || found.numberedItems > 1),
	);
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
	const commands = findSetupCommands(summary.codeBlocks);
	if (commands.length > 0) {
		return {
			kind: "met",
			summary: `A code block gives set-up commands (${commands[0]}), though no section is named for setup.`,
			evidence: [
				{ label: "Set-up commands", value: commands.join("\n"), ...readmeLink },
			],
		};
	}
	if (opensByLink(facts, text)) {
		return {
			kind: "met",
			summary:
				"This project is tried by opening a link, and the README links to it.",
			evidence: [
				{
					label: "Playable URL",
					value: "linked from the README",
					...readmeLink,
				},
			],
		};
	}
	const heading = summary.sections.find((found) =>
		found.kinds.includes("setup"),
	);
	return missing(
		facts,
		heading
			? `The section "${heading.heading}" has no commands or numbered steps, so it does not show how to set the project up.`
			: "The README does not explain how to set the project up: it has no installation or getting started section and no set-up commands.",
		[{ ...headingsEvidence(summary.sections), ...readmeLink }],
	);
};

export const readmeRun: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { summary, text } = read.readme;
	const readmeLink = { url: read.source.url, source: read.source };
	if (summary.runCommands.length > 0) {
		return {
			kind: "met",
			summary: `The README shows how to start the project (${summary.runCommands[0]}).`,
			evidence: [
				{
					label: "Run commands",
					value: summary.runCommands.join("\n"),
					...readmeLink,
				},
			],
		};
	}
	const section = summary.sections.find(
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
	if (opensByLink(facts, text)) {
		return {
			kind: "met",
			summary:
				"This project is tried by opening a link, and the README links to it.",
			evidence: [
				{
					label: "Playable URL",
					value: "linked from the README",
					...readmeLink,
				},
			],
		};
	}
	return missing(
		facts,
		"The README does not say how to run or use the project: no usage section, no command that starts it and no link to the live version.",
		[{ ...headingsEvidence(summary.sections), ...readmeLink }],
	);
};

const techNames = (
	facts: Facts,
): { names: string[]; label: string } | Outcome => {
	const languages = gathered(facts.languages, "The languages");
	const files = gathered(facts.files, "The package files");
	if (!languages.ok && !files.ok) return unreadable("The languages", languages);
	const named = languages.ok
		? Object.keys(languages.value).filter(
				(name) => !ambiguousLanguages.includes(name.toLowerCase()),
			)
		: [];
	const packages = files.ok ? declaredPackages(files.value) : [];
	return {
		names: [...named, ...packages],
		label: languages.ok ? "languages and packages" : "packages",
	};
};

const readmeTech: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { summary, text } = read.readme;
	const readmeLink = { url: read.source.url, source: read.source };
	const section = summary.sections.find(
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
	const mentioned = termsIn(text, known.names);
	const evidence: Evidence[] = [
		{
			label: `The project's ${known.label} the README mentions`,
			value: mentioned.length > 0 ? mentioned.join(", ") : "none",
			...readmeLink,
		},
	];
	if (mentioned.length >= 2) {
		return {
			kind: "met",
			summary: `The README names the technology: ${mentioned.slice(0, 4).join(", ")}.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary:
			"The README does not say what the project is made with: no 'Built with' section, and fewer than two of its languages or packages are named.",
		evidence,
	};
};

export const readmeHowtoChecks: Record<string, Check> = {
	"README-SETUP": readmeSetup,
	"README-RUN": readmeRun,
	"README-TECH": readmeTech,
};
