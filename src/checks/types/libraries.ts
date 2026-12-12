import { exportedNames, namesIn } from "../../analyse/exported-names.ts";
import { containsPhrase, normalise } from "../../analyse/words.ts";
import {
	docsFolders,
	docsHosts,
	usageHeadingWords,
} from "../../catalogue/library-docs-words.ts";
import { whyText } from "../../catalogue/why-text.ts";
import type { Facts } from "../../model/facts.ts";
import type { ReadmeSummary } from "../../model/readme.ts";
import type { Check } from "../context.ts";
import { type DocsRead, readDocs } from "../docs-read.ts";
import { question } from "../question.ts";
import { readReadme } from "../readme-read.ts";
import { list } from "../readme-text.ts";
import { gathered } from "../unreadable.ts";

/** What the entry files declare, and how much of it the README mentions. */
type NameSurvey = {
	names: string[];
	documented: string[];
	files: string[];
	/** Where the names were looked for: the README, and the docs files when any were read. */
	place: string;
	/** Why no names were found, when that is not simply that the files declare none. */
	note?: string;
};

/** The README text and the text of the docs files read, one string to search for names. */
const searchText = (readmeText: string, docs: DocsRead): string =>
	[readmeText, ...docs.files.map((file) => file.text)].join("\n\n");

function surveyNames(
	facts: Facts,
	readmeText: string,
	docs: DocsRead,
): NameSurvey {
	const place =
		docs.files.length > 0 ? "the README or the docs files" : "the README";
	const entry = gathered(facts.entry, "The library's entry files");
	if (!entry.ok) {
		return {
			names: [],
			documented: [],
			files: [],
			place,
			note: `the entry files could not be read (${whyText(entry.why)})`,
		};
	}
	const read = Object.entries(entry.value).flatMap(([path, file]) =>
		file.ok ? [{ path, names: exportedNames(path, file.text) }] : [],
	);
	const names = [...new Set(read.flatMap(({ names }) => names))];
	return {
		names,
		documented: namesIn(names, searchText(readmeText, docs)),
		files: read.map(({ path }) => path),
		place,
		...(read.length === 0 ? { note: "no entry file was found" } : {}),
	};
}

const namesLabel = "Exported names found and how many appear in the docs";

function namesRow(survey: NameSurvey): [string, string] {
	const { names, documented, files, place, note } = survey;
	if (names.length === 0) {
		return [
			namesLabel,
			`none found (${note ?? `${list(files)} declares no names that shipshape reads`})`,
		];
	}
	const missing = names.filter((name) => !documented.includes(name));
	const where = `${names.length} names in ${list(files, 3)}`;
	return [
		namesLabel,
		missing.length === 0
			? `${where}: all appear in ${place}`
			: `${where}: ${documented.length} appear in ${place}; not in ${place}: ${list(missing, 6)}`,
	];
}

function questionText(survey: NameSurvey): string {
	const ask = "Do the docs cover all of the library's functions?";
	if (survey.names.length === 0) {
		return `${ask} No exported names could be read, so judge from the README.`;
	}
	return `${ask} ${survey.documented.length} of ${survey.names.length} exported names appear in ${survey.place}.`;
}

function usageRow(summary: ReadmeSummary): [string, string] {
	const heading = summary.headings.find((candidate) =>
		usageHeadingWords.some((word) =>
			containsPhrase(normalise(candidate.text), word),
		),
	);
	const blocks = summary.codeBlocks.length;
	const parts = [
		blocks === 0
			? "no code blocks"
			: `${blocks} code block${blocks === 1 ? "" : "s"}`,
		...(heading ? [`a heading "${heading.text}"`] : []),
	];
	return ["A usage example in the README", parts.join(", ")];
}

function isDocsLink(url: string): boolean {
	try {
		const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
		return (
			host.startsWith("docs.") ||
			docsHosts.some((docs) => host === docs || host.endsWith(`.${docs}`))
		);
	} catch {
		return false;
	}
}

/** The top-level folders of the repository that hold documentation. */
function docsFoldersIn(facts: Facts): string[] {
	if (!facts.tree?.ok) return [];
	const tops = facts.tree.value.entries
		.filter((entry) => entry.path.includes("/"))
		.map((entry) => entry.path.slice(0, entry.path.indexOf("/")));
	return [...new Set(tops)].filter((top) =>
		docsFolders.includes(top.toLowerCase()),
	);
}

function docsRow(
	facts: Facts,
	summary: ReadmeSummary,
	docs: DocsRead,
): [string, string] {
	const found = [
		...docsFoldersIn(facts).map((folder) => `the folder ${folder}/`),
		...summary.links
			.map((link) => link.url)
			.filter(isDocsLink)
			.map((url) => `the link ${url}`),
	];
	const read =
		docs.files.length > 0
			? ` (read: ${list(docs.files.map((file) => file.path))})`
			: docs.note !== undefined
				? ` (${docs.note})`
				: "";
	return [
		"A docs folder or docs site link",
		found.length > 0 ? `${list(found)}${read}` : `none${read}`,
	];
}

const libDocs: Check = ({ facts }) => {
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { text, summary } = read.readme;
	const docs = readDocs(facts);
	const survey = surveyNames(facts, text, docs);
	return question(questionText(survey), [
		namesRow(survey),
		usageRow(summary),
		docsRow(facts, summary, docs),
	]);
};

export const libraryChecks: Record<string, Check> = {
	"LIB-DOCS": libDocs,
};
