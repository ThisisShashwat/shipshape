import { countWords } from "../analyse/words.ts";
import { readmeThresholds } from "../catalogue/thresholds.ts";
import type { TreeFacts } from "../model/github.ts";
import type { Evidence } from "../model/outcome.ts";
import type { Check } from "./context.ts";
import { hostName } from "./host-name.ts";
import { unreadableLanguage } from "./readme-language.ts";
import { isStarterText, type ReadmeRead, readReadme } from "./readme-read.ts";
import { counted, excerpt, percent } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

const readmeName = /^readme(\.[a-z0-9]+)?$/i;
/** The places GitHub looks for a README, in the order it prefers them. */
const readmeFolders = [".github", "", "docs"] as const;

/** The README files in the tree, the one GitHub shows first listed first. */
function readmePaths(tree: TreeFacts): string[] {
	return readmeFolders.flatMap((folder) =>
		tree.entries
			.filter((entry) => {
				if (entry.type !== "blob") return false;
				const slash = entry.path.lastIndexOf("/");
				const dir = slash === -1 ? "" : entry.path.slice(0, slash);
				return dir === folder && readmeName.test(entry.path.slice(slash + 1));
			})
			.map((entry) => entry.path),
	);
}

const readmePresent: Check = ({ facts }) => {
	const readme = gathered(facts.readme, "The README");
	const repo = gathered(facts.repo, "The repository");
	const link = { url: readme.source.url, source: readme.source };
	if (!readme.ok) {
		if (!repo.ok) return unreadable("The repository", repo);
		if (readme.why.reason === "not-found") {
			return {
				kind: "notMet",
				summary: "The repository has no README.",
				evidence: [{ label: "README", value: "not found", ...link }],
			};
		}
		return unreadable("The README", readme);
	}
	const tree = gathered(facts.tree, "The list of files");
	const path = tree.ok ? readmePaths(tree.value)[0] : undefined;
	const evidence: Evidence[] = [
		{ label: "README", value: path ?? `found by ${hostName(facts)}`, ...link },
		...(readme.value.truncated
			? [
					{
						label: "Note",
						value: "The README is very long: only the first part was read.",
					},
				]
			: []),
	];
	if (path?.includes("/")) {
		return {
			kind: "met",
			summary: `The repository has a README, in ${path} rather than at the top level. ${hostName(facts)} still finds it, but a README.md at the top is the one every visitor expects.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: path
			? `The repository has a README (${path}).`
			: "The repository has a README.",
		evidence,
	};
};

/** The evidence fields that point at the README itself. */
const linkOf = (read: Extract<ReadmeRead, { readme: unknown }>) => ({
	url: read.source.url,
	source: read.source,
});

const readmeWhat: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { summary } = read.readme;
	const { whatWords } = readmeThresholds;
	const first: Evidence = {
		label: "First paragraph",
		value: summary.firstParagraph
			? `${excerpt(summary.firstParagraph)} (${counted(summary.firstParagraphWords, "word")})`
			: "none: the README has no opening paragraph of prose",
		...linkOf(read),
	};
	if (isStarterText(summary.template)) {
		return {
			kind: "notMet",
			summary: `The README is the text that came with ${summary.template?.name}, so it does not say what this project is.`,
			evidence: [first],
		};
	}
	if (summary.firstParagraphWords >= whatWords) {
		return {
			kind: "met",
			summary: `The README opens with a paragraph of ${summary.firstParagraphWords} words.`,
			evidence: [first],
		};
	}
	if (summary.openingParagraphWords >= whatWords) {
		return {
			kind: "met",
			summary: `The README opens with a short line and then a paragraph of ${summary.openingParagraphWords} words.`,
			evidence: [
				first,
				{
					label: "Longest opening paragraph",
					value: counted(summary.openingParagraphWords, "word"),
				},
			],
		};
	}
	const taglineWords = countWords(summary.tagline ?? "");
	if (summary.tagline !== undefined && taglineWords >= whatWords) {
		return {
			kind: "met",
			summary: `The line under the title says what the project is: "${excerpt(summary.tagline)}" (${counted(taglineWords, "word")}).`,
			evidence: [
				first,
				{
					label: "Line under the title",
					value: `${excerpt(summary.tagline)} (${counted(taglineWords, "word")})`,
				},
			],
		};
	}
	const about = summary.sections.find(
		(section) => section.kinds.includes("what") && section.words >= whatWords,
	);
	if (about !== undefined) {
		return {
			kind: "met",
			summary: `The section "${about.heading}" says what the project is (${counted(about.words, "word")}).`,
			evidence: [
				first,
				{
					label: "Section",
					value: `${about.heading}, ${counted(about.words, "word")}`,
				},
			],
		};
	}
	if (summary.proseWords === 0) {
		return {
			kind: "notMet",
			summary:
				"The README has no text of its own beyond headings, badges, images and links, so it does not say what the project is.",
			evidence: [first],
		};
	}
	// A short opening in another language may have its description under a heading this rule does not
	// know ("Sobre o projeto"), so it is for a person to read, not a warning.
	return (
		unreadableLanguage(
			summary.language,
			"a paragraph, a line under the title or an 'About' section that says what the project is",
			linkOf(read),
			[first],
		) ?? {
			kind: "borderline",
			summary:
				summary.firstParagraph === undefined
					? "The README is only a list: there is no opening paragraph saying what the project is."
					: `The first paragraph is ${counted(summary.firstParagraphWords, "word")}, too short to say what the project is and who it is for (${whatWords} or more are needed).`,
			evidence: [first],
		}
	);
};

const readmeSubstance: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { proseWords, template } = read.readme.summary;
	// The words of a starter's text (a framework's default README) are not the project's own.
	const words = template?.ownProseWords ?? proseWords;
	const starterWords = Math.max(0, proseWords - words);
	const starter =
		template !== undefined && starterWords > 0
			? `the text that came with ${template.name} (${counted(starterWords, "word")})`
			: undefined;
	const ofItsOwn =
		starter === undefined ? "" : ` of its own, not counting ${starter}`;
	const { stubWords, solidWords } = readmeThresholds;
	const evidence: Evidence[] = [
		{
			label: "Words of prose",
			value: `${words} (headings, badges, link-only lines and code are not counted${starter === undefined ? "" : `, and neither is ${starter}`})`,
			...linkOf(read),
		},
	];
	if (words < stubWords) {
		return {
			kind: "notMet",
			summary: `The README has ${counted(words, "word")} of prose${ofItsOwn}: a stub (${stubWords} or more are needed).`,
			evidence,
		};
	}
	if (words < solidWords) {
		return {
			kind: "borderline",
			summary: `The README has ${counted(words, "word")} of prose${ofItsOwn}: short, where ${solidWords} or more explain a project properly.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `The README has ${counted(words, "word")} of prose${ofItsOwn}.`,
		evidence,
	};
};

const readmeNotTemplate: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { template } = read.readme.summary;
	if (template === undefined) {
		return {
			kind: "met",
			summary:
				"The README shares no sentence with the starter READMEs shipshape knows.",
			evidence: [
				{
					label: "Starter text",
					value: "none found",
					...linkOf(read),
				},
			],
		};
	}
	const evidence: Evidence[] = [
		{ label: "Closest starter", value: template.name, ...linkOf(read) },
		{
			label: "Share of the README that is the starter's text",
			value: percent(template.overlap),
		},
		{ label: "Starter sentences", value: String(template.distinctiveLines) },
		{
			label: "Words of the README's own prose",
			value: String(template.ownProseWords),
		},
	];
	if (isStarterText(template)) {
		return {
			kind: "notMet",
			summary:
				template.ownProseWords === 0
					? `The README is the text that came with ${template.name}, with no words of its own.`
					: `${percent(template.overlap)} of the README is the unchanged text that came with ${template.name}.`,
			evidence,
		};
	}
	return {
		kind: "borderline",
		summary: `The README still has leftover text from ${template.name} next to the project's own words. Remove the lines that are not about this project.`,
		evidence,
	};
};

export const readmeChecks: Record<string, Check> = {
	"README-PRESENT": readmePresent,
	"README-WHAT": readmeWhat,
	"README-SUBSTANCE": readmeSubstance,
	"README-NOT-TEMPLATE": readmeNotTemplate,
};
