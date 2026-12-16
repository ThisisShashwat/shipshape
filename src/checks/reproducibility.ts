import {
	findDependencyLines,
	findSetupCommands,
	shellCommandLines,
} from "../analyse/readme-commands.ts";
import { noDependenciesSentence } from "../analyse/readme-no-install.ts";
import { isIgnoredPath, treeRoles } from "../analyse/tree.ts";
import {
	embeddedDependencyFiles,
	manifestConventions,
	notADependencyFile,
} from "../catalogue/manifest-conventions.ts";
import { envAssignment } from "../catalogue/readme-words.ts";
import type { Facts } from "../model/facts.ts";
import type { Outcome } from "../model/outcome.ts";
import type { ReadmeSummary } from "../model/readme.ts";
import type { Check } from "./context.ts";
import { hostName } from "./host-name.ts";
import { readmeRun, readmeSetup } from "./readme-howto.ts";
import { isStarterText, readReadme } from "./readme-read.ts";
import { counted, termText } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

/**
 * A language with at most this many files, and under one tenth of the source files, is a stray: it
 * needs no dependency file of its own. So is one under a twentieth of them however many files it
 * has: the scripts and tools beside a project in another language (seven Python scripts in an
 * Elixir site of a hundred files).
 */
const strayFiles = 2;
const strayShare = 10;
const smallShare = 20;

/** The sentence of the README that says the project has no packages, with where it was read; undefined when it says none or cannot be read. */
function statedNoPackages(facts: Facts) {
	const read = readReadme(facts);
	if ("stop" in read) return undefined;
	const sentence = noDependenciesSentence(read.readme.text);
	return sentence === undefined
		? undefined
		: { sentence, url: read.source.url, source: read.source };
}

const reproDeps: Check = ({ facts }) => {
	const tree = gathered(facts.tree, "The list of files");
	if (!tree.ok) return unreadable("The list of files", tree);
	const roles = treeRoles(tree.value);
	const languages = Object.keys(roles.sourceFiles);
	const manifests = roles.manifests
		.filter(
			(found) =>
				found.language !== "JavaScript" || !notADependencyFile.test(found.path),
		)
		.map((found) => ({ path: found.path, ecosystem: found.language }));
	const embedded = tree.value.entries
		.filter(
			(entry) =>
				entry.type === "blob" &&
				!isIgnoredPath(entry.path) &&
				embeddedDependencyFiles.test(entry.path.toLowerCase()),
		)
		.map((entry) => ({ path: entry.path, ecosystem: "C and C++" }));
	manifests.push(...embedded);
	const totalFiles = Object.values(roles.sourceFiles).reduce(
		(sum, count) => sum + count,
		0,
	);
	/** One or two files of a language in a project of another (a script beside a Swift app) are not a project of that language. */
	const isStray = (language: string): boolean => {
		const count = roles.sourceFiles[language] ?? 0;
		return (
			(count <= strayFiles && count * strayShare < totalFiles) ||
			count * smallShare < totalFiles
		);
	};
	const needed = languages.flatMap((language) => {
		const convention = manifestConventions[language];
		if (convention === undefined || isStray(language)) return [];
		if (convention.exemptWith?.some((other) => languages.includes(other))) {
			return [];
		}
		return [{ language, ...convention }];
	});
	const wanting = needed.filter(
		(want) => !manifests.some((found) => found.ecosystem === want.ecosystem),
	);
	const evidence = [
		{
			label: "Source files",
			value:
				languages
					.map((name) => `${name} ${roles.sourceFiles[name]}`)
					.join(", ") || "none",
			url: tree.source.url,
			source: tree.source,
		},
		{
			label: "Dependency files",
			value: manifests.map((found) => found.path).join(", ") || "none",
		},
	];
	if (needed.length === 0) {
		return {
			kind: "notApplicable",
			summary:
				"The source files are of languages that need no dependency file (plain web pages, for one), so there is nothing to look for.",
		};
	}
	if (wanting.length === 0) {
		return {
			kind: "met",
			summary: `The dependencies are declared (${manifests.map((found) => found.path).join(", ")}).`,
			evidence,
		};
	}
	// A README that says the project has no packages leaves nothing to list in a file that only lists packages.
	const claim = wanting.every((want) => want.listsPackagesOnly)
		? statedNoPackages(facts)
		: undefined;
	if (claim !== undefined) {
		return {
			kind: "met",
			summary: `The README says the project has no packages to get ("${claim.sentence}"), so there is no dependency file to look for.`,
			evidence: [
				...evidence,
				{
					label: "The README says",
					value: claim.sentence,
					url: claim.url,
					source: claim.source,
				},
			],
		};
	}
	const first = wanting[0];
	const lacking = [...new Set(wanting.map((want) => want.language))].join(
		" and ",
	);
	const summary = `The repository has ${lacking} files but no ${first?.files}, so someone cannot install what the project needs with one command.`;
	if (tree.value.truncated) {
		return {
			kind: "borderline",
			summary: `${summary} (The list of files was cut by ${hostName(facts)}, so the file may be in the part that was not read.)`,
			evidence,
		};
	}
	return { kind: "notMet", summary, evidence };
};

const reproEnv: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const tree = gathered(facts.tree, "The list of files");
	if (!tree.ok) return unreadable("The list of files", tree);
	const { summary } = read.readme;
	const roles = treeRoles(tree.value).roles;
	const examples = roles["env-example"] ?? [];
	const committed = roles["env-file"] ?? [];
	// A key the README calls optional, or names in a list of what the project handles, is not a
	// setting someone has to provide, so it is shown but does not call for an example file.
	const mentioned = summary.settings
		.filter(({ stance }) => stance === "required" || stance === "mentioned")
		.map(({ term }) => term);
	const shownInReadme = summary.codeBlocks.some((block) =>
		envAssignment.test(block.text),
	);
	const evidence = [
		{
			label: "The README mentions",
			value:
				summary.settings.length > 0
					? summary.settings.map(termText).join(", ")
					: "no settings or keys",
			url: read.source.url,
			source: read.source,
		},
		{
			label: "Example file",
			value: examples.join(", ") || "none",
		},
		...(committed.length > 0
			? [{ label: "Committed .env file", value: committed.join(", ") }]
			: []),
	];
	if (committed.length > 0) {
		return {
			kind: "borderline",
			summary: `A .env file is committed to the repository (${committed.join(", ")}). Check that it holds no real keys, and share example values in a .env.example instead.`,
			evidence,
		};
	}
	if (mentioned.length === 0) {
		return {
			kind: "met",
			summary: "The README mentions no settings or keys that need documenting.",
			evidence,
		};
	}
	if (examples.length === 0 && !shownInReadme) {
		return {
			kind: "borderline",
			summary: `The README mentions settings or keys (${mentioned.join(", ")}), but there is no .env.example and no example values in the README.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `The settings the README mentions come with example values (${examples[0] ?? "a code block in the README"}).`,
		evidence,
	};
};

const shownSteps = 15;

/**
 * The command lines under the setup and usage headings, or failing that every set-up and run
 * command of the README, those written in its text (README-SETUP and README-RUN accept them)
 * included, unless the README is a starter's unchanged text: its commands are the starter's.
 */
function stepsOf(summary: ReadmeSummary): string[] {
	const names = new Set(
		summary.sections
			.filter(
				(section) =>
					section.kinds.includes("setup") || section.kinds.includes("run"),
			)
			.map((section) => section.heading),
	);
	const under = shellCommandLines(
		summary.codeBlocks.filter(
			(block) => block.section !== undefined && names.has(block.section),
		),
	);
	const inText = isStarterText(summary.template)
		? []
		: [...summary.inlineCommands.setup, ...summary.inlineCommands.run];
	const lines =
		under.length > 0
			? under
			: [
					...findSetupCommands(summary.codeBlocks),
					...findDependencyLines(summary.codeBlocks),
					...summary.runCommands,
					...inText,
				];
	return [...new Set(lines)];
}

const outcomeWord: Record<Outcome["kind"], string> = {
	met: "met",
	notMet: "not met",
	borderline: "borderline",
	needsPerson: "needs a person",
	unavailable: "could not be read",
	notApplicable: "not applicable",
};

const related: Record<string, Check> = {
	"README-SETUP": readmeSetup,
	"README-RUN": readmeRun,
	"REPRO-DEPS": reproDeps,
	"REPRO-ENV": reproEnv,
};

function stepsText(steps: readonly string[]): string {
	if (steps.length === 0) {
		return "No commands were found in a setup or usage section.";
	}
	const shown = steps.slice(0, shownSteps).map((line) => `  ${line}`);
	const more =
		steps.length > shownSteps
			? [`  and ${steps.length - shownSteps} more`]
			: [];
	return ["Commands in the setup and usage sections:", ...shown, ...more].join(
		"\n",
	);
}

const reproMinimal: Check = (context) => {
	const read = readReadme(context.facts);
	if ("stop" in read) return read.stop;
	const steps = stepsOf(read.readme.summary);
	const results = Object.entries(related).map(([id, check]) => {
		const outcome = check(context);
		return `  ${id}: ${outcomeWord[outcome.kind]}, ${outcome.summary}`;
	});
	const value = [stepsText(steps), "Related results:", ...results].join("\n");
	return {
		kind: "needsPerson",
		summary: `${steps.length > 0 ? `The README has ${counted(steps.length, "set-up or run command line")}.` : "The README has no set-up or run commands."} Following only the README, could someone with little technical knowledge get it running or recreate it?`,
		evidence: [
			{
				label: "The setup steps and the related results",
				value,
				url: read.source.url,
				source: read.source,
			},
		],
	};
};

export const reproducibilityChecks: Record<string, Check> = {
	"REPRO-MINIMAL": reproMinimal,
	"REPRO-DEPS": reproDeps,
	"REPRO-ENV": reproEnv,
};
