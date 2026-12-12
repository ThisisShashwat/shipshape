import { digestCommits } from "../analyse/commits.ts";
import { findHostEntry } from "../analyse/host.ts";
import { treeRoles } from "../analyse/tree.ts";
import { foldedTermsIn } from "../analyse/words.ts";
import {
	courseCodePattern,
	hackathonTopics,
	hackathonWords,
	hackClubOwners,
	institutionWords,
	originWords,
	schoolWords,
} from "../catalogue/eligibility-words.ts";
import { hackathonHosts } from "../catalogue/hosts.ts";
import { whyText } from "../catalogue/why-text.ts";
import type { Fact } from "../model/fact.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence } from "../model/outcome.ts";
import type { Check } from "./context.ts";
import { isStarterText } from "./readme-read.ts";
import { list, readmeOf } from "./readme-text.ts";
import { counted, percent } from "./text.ts";

/** What a fact says, or why it is not known: evidence for a question that is asked whatever could be read. */
function known<T>(
	fact: Fact<T> | undefined,
	say: (value: T) => string,
): string {
	if (fact === undefined) return "not read";
	return fact.ok ? say(fact.value) : `not known (${whyText(fact.why)})`;
}

/** The owner and name of the repository, from what was read or else from the Code URL. */
function repositoryOf(
	facts: Facts,
): { owner: string; name: string } | undefined {
	if (facts.repo?.ok) {
		return { owner: facts.repo.value.owner, name: facts.repo.value.name };
	}
	return facts.code.ok && facts.code.value.provider === "github"
		? { owner: facts.code.value.owner, name: facts.code.value.name }
		: undefined;
}

/** The README's words and the description: where the keyword hits are looked for. */
function writtenText(facts: Facts): { text: string; missing?: string } {
	const readme = readmeOf(facts);
	return {
		text: [readme.text, facts.submission.description ?? ""].join("\n"),
		...(readme.missing === undefined ? {} : { missing: readme.missing }),
	};
}

const keywordNote = (missing: string | undefined): string =>
	missing === undefined ? "" : ` (${missing})`;

const paidWork: Check = ({ facts }) => {
	const repository = repositoryOf(facts);
	const isHackClub =
		repository !== undefined &&
		hackClubOwners.includes(repository.owner.toLowerCase());
	return {
		kind: "needsPerson",
		summary: isHackClub
			? "The repository belongs to Hack Club's GitHub organization: check that this was not built as part of paid work for Hack Club."
			: "Nothing in the repository's owner points at paid work for Hack Club, but only the submitter knows: check that this was made on their own unpaid time.",
		evidence: [
			{
				label:
					"Whether the repository belongs to Hack Club's GitHub organization",
				value:
					repository === undefined
						? "not known (the Code URL is not a GitHub repository)"
						: isHackClub
							? `yes (owner: ${repository.owner})`
							: `no (owner: ${repository.owner})`,
			},
		],
	};
};

/** A repository named `<assignment>-<username>`, the form GitHub Classroom gives. */
function isClassroomName(repository: { owner: string; name: string }): boolean {
	const owner = repository.owner.toLowerCase();
	const name = repository.name.toLowerCase();
	return name.endsWith(`-${owner}`) && name.length > owner.length + 1;
}

const school: Check = ({ facts }) => {
	const { text, missing } = writtenText(facts);
	const repository = repositoryOf(facts);
	const words = foldedTermsIn(text, schoolWords);
	const institutions = foldedTermsIn(text, institutionWords);
	const codes = [
		...new Set([...text.matchAll(courseCodePattern)].map((m) => m[0])),
	];
	const classroom = repository !== undefined && isClassroomName(repository);
	const hits = words.length + institutions.length + codes.length;
	const found = [
		...(words.length > 0 ? [`words: ${list(words)}`] : []),
		...(codes.length > 0 ? [`course codes: ${list(codes)}`] : []),
		...(institutions.length > 0 ? [`schools: ${list(institutions)}`] : []),
	];
	return {
		kind: "needsPerson",
		summary:
			hits === 0 && !classroom
				? "No word that points at a school assignment was found in the README or description, but only the submitter knows: check that this is not one."
				: "Some words in the README or description, or the repository's name, may point at a school assignment: check that this is not one.",
		evidence: [
			{
				label: "Keyword hits",
				value: `${found.length > 0 ? found.join("\n") : "none"}${keywordNote(missing)}`,
			},
			{
				label: "Repository name",
				value:
					repository === undefined
						? "not known (the Code URL is not a GitHub repository)"
						: classroom
							? `"${repository.name}" is in the form GitHub Classroom gives (assignment-username)`
							: "not in the form GitHub Classroom gives",
			},
		],
	};
};

const hackathonLinks = (facts: Facts): string[] => {
	const addresses = [
		...(readmeOf(facts).summary?.links.map((link) => link.url) ?? []),
		facts.submission.playableUrl,
		...(facts.submission.description?.match(/https?:\/\/\S+/g) ?? []),
	];
	return [
		...new Set(
			addresses.filter((address) => {
				try {
					const url = new URL(address);
					return findHostEntry(
						{ host: url.hostname, path: url.pathname },
						hackathonHosts,
					);
				} catch {
					return false;
				}
			}),
		),
	];
};

const hackathon: Check = ({ facts }) => {
	const { text, missing } = writtenText(facts);
	const words = foldedTermsIn(text, hackathonWords);
	const links = hackathonLinks(facts);
	const topics = facts.repo?.ok
		? facts.repo.value.topics.filter((topic) =>
				hackathonTopics.includes(topic.toLowerCase()),
			)
		: [];
	const hits = words.length + links.length + topics.length;
	return {
		kind: "needsPerson",
		summary:
			hits === 0
				? "Nothing in the README, description, links or topics points at a hackathon, but only the submitter knows: check that this was not made for a hackathon that is not Hack Club's. If it was, say whether it was registered in a Hack Club program before the hackathon began, or continued after it."
				: "Something in the README, description, links or topics points at a hackathon: check whether it was made for one that is not Hack Club's. If it was, say whether it was registered in a Hack Club program before the hackathon began, or continued after it.",
		evidence: [
			{
				label: "Keyword hits",
				value: `${words.length > 0 ? list(words) : "none"}${keywordNote(missing)}`,
			},
			{
				label: "Links to hackathon sites",
				value: links.length > 0 ? links.join("\n") : "none",
			},
			{
				label: "Repository topics",
				value: known(facts.repo, () =>
					topics.length > 0 ? list(topics) : "none about a hackathon",
				),
			},
		],
	};
};

function originEvidence(facts: Facts): Evidence[] {
	const readme = readmeOf(facts);
	const repository = repositoryOf(facts);
	const finalFiles = facts.tree?.ok
		? treeRoles(facts.tree.value).fileCount
		: undefined;
	const template = readme.summary?.template;
	const words = foldedTermsIn(
		`${repository?.name ?? ""} ${readme.text}`,
		originWords,
	);
	return [
		{
			label: "Fork or template origin",
			value: known(facts.repo, (repo) =>
				repo.forkOf
					? `a fork of ${repo.forkOf}`
					: repo.templateOf
						? `made from the template ${repo.templateOf}`
						: "neither a fork nor made from a template",
			),
		},
		{
			label: "README match",
			value:
				readme.summary === undefined
					? (readme.missing ?? "not read")
					: template === undefined
						? "no starter text matched"
						: `${template.name}: ${percent(template.overlap)} of the README's words are that starter's text${isStarterText(template) ? ", the README is the starter's unchanged text" : ""} (${counted(template.ownProseWords, "word")} of its own)`,
		},
		{
			label: "First-commit share",
			value: known(facts.commits, (commits) => {
				const digest = digestCommits(commits, finalFiles);
				return digest.firstCommitShare === undefined
					? "not known (the first commit's files or the file list could not be read)"
					: `${percent(digest.firstCommitShare)} of the ${finalFiles} files in the repository now were in the first commit`;
			}),
		},
		{
			label: "Words in the name or README",
			value: words.length > 0 ? list(words) : "none",
		},
	];
}

const original: Check = ({ facts }) => ({
	kind: "needsPerson",
	summary:
		"Here is what is known about where the project started. shipshape cannot tell whose work it is: check that it shows the submitter's own work beyond any tutorial or source it started from.",
	evidence: originEvidence(facts),
});

export const eligibilityChecks: Record<string, Check> = {
	"ELIG-NOT-PAID-WORK": paidWork,
	"ELIG-NOT-SCHOOL": school,
	"ELIG-NOT-EXT-HACKATHON": hackathon,
	"ELIG-ORIGINAL": original,
};
