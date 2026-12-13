import { repositoryContent } from "../analyse/content.ts";
import { treeRoles } from "../analyse/tree.ts";
import { providerName, readableNames } from "../catalogue/provider-names.ts";
import type { CodeUrlNote, CodeUrlProblem } from "../model/code-url.ts";
import { readableProviders } from "../model/code-url.ts";
import type { Evidence } from "../model/outcome.ts";
import { codeFull } from "./code-full.ts";
import type { Check } from "./context.ts";
import { hostName } from "./host-name.ts";
import { gathered, unreadable } from "./unreadable.ts";

const problemText: Record<CodeUrlProblem, string> = {
	empty: "The Code URL is empty.",
	"missing-scheme": "The link does not start with https://.",
	"unsupported-scheme":
		"This is not a web link: it must start with https:// (or http://).",
	"not-a-url": "This text is not a web link.",
	profile: "This is a profile page, not a repository.",
	gist: "This is a gist, not a repository.",
	"pages-site":
		"This is a github.io site made from a repository, not the repository itself.",
	"raw-file": "This is a link to one raw file, not to the repository.",
	archive: "This is a ZIP or other archive, not a repository.",
	"not-a-repository": "This page is not a code repository.",
};

function noteText(note: CodeUrlNote): string {
	switch (note.kind) {
		case "http-upgraded":
			return "The link used http; shipshape read it as https.";
		case "path-cut":
			return `The link went deeper than the repository (${note.removed}); shipshape used the repository itself.`;
		case "git-suffix-removed":
			return "The link ended in .git; shipshape left that off.";
		case "ssh-address":
			return "The link was an SSH address (git@...); shipshape read it as the web address.";
		case "unknown-host":
			return "This host is not a code host shipshape knows, so it was taken to be a self-hosted one.";
	}
}

const codeUrlValid: Check = ({ facts }) => {
	const { code, submission } = facts;
	const link: Evidence = {
		label: "Code URL",
		value: submission.codeUrl.trim() || "(empty)",
	};
	if (!code.ok) {
		const problem =
			code.problem === "not-a-repository" && code.detail
				? `This page (${code.detail}) is not a code repository.`
				: problemText[code.problem];
		return {
			kind: "notMet",
			summary: problem,
			evidence: [
				link,
				{ label: "Problem", value: problem },
				...(code.suggestion
					? [{ label: "Did you mean", value: code.suggestion }]
					: []),
			],
		};
	}
	const repo = code.value;
	const evidence: Evidence[] = [
		link,
		{ label: "Repository", value: `${repo.owner}/${repo.name}`, url: repo.url },
		...repo.notes.map((note) => ({ label: "Note", value: noteText(note) })),
	];
	const types = facts.types.chosen;
	if (repo.pull !== undefined && !types.includes("contribution")) {
		const summary =
			"This is a link to a pull request, which is right only for a contribution to someone else's project.";
		return {
			kind: types.length === 0 ? "borderline" : "notMet",
			summary,
			evidence: [
				...evidence,
				{ label: "Pull request", value: `#${repo.pull}` },
			],
		};
	}
	return {
		kind: "met",
		summary: `The Code URL names the repository ${repo.owner}/${repo.name}.`,
		evidence,
	};
};

const codeHost: Check = ({ facts }) => {
	const { code, submission } = facts;
	if (!code.ok) {
		if (code.problem !== "not-a-repository" && code.problem !== "archive") {
			return {
				kind: "notApplicable",
				summary:
					"The Code URL could not be read as a repository link (see the rule above), so its host is not judged.",
			};
		}
		const where = code.detail ? ` (${code.detail})` : "";
		return {
			kind: "notMet",
			summary: `The link${where} is not a repository on a code host.`,
			evidence: [
				{ label: "Code URL", value: submission.codeUrl.trim() },
				{ label: "Problem", value: problemText[code.problem] },
			],
		};
	}
	const { provider, host } = code.value;
	const evidence: Evidence[] = [
		{ label: "Host", value: host },
		{ label: "Provider", value: providerName[provider] },
	];
	if (readableProviders.includes(provider)) {
		return {
			kind: "met",
			summary: `The code is on ${providerName[provider]}.`,
			evidence,
		};
	}
	if (provider === "other") {
		return {
			kind: "borderline",
			summary: `${host} is not a code host shipshape knows: it was taken to be a self-hosted one, which could not be confirmed.`,
			evidence,
		};
	}
	return {
		kind: "met",
		summary: `The code is on ${providerName[provider]}. shipshape reads repository contents on ${readableNames} only for now, so the rules that read files show as needing a look.`,
		evidence,
	};
};

const codePublic: Check = ({ facts }) => {
	const repo = gathered(facts.repo, "The repository");
	if (!repo.ok) {
		const link = { label: "Repository", url: repo.source.url };
		if (repo.why.reason === "not-found") {
			return {
				kind: "notMet",
				summary: `${hostName(facts)} shows nothing at this address to a visitor who is not signed in: the repository is private, or the link has a typo.`,
				evidence: [{ ...link, value: "not found", source: repo.source }],
			};
		}
		if (repo.why.reason === "forbidden") {
			return {
				kind: "notMet",
				summary: `${hostName(facts)} refused to show this repository to a visitor.`,
				evidence: [{ ...link, value: "access refused", source: repo.source }],
			};
		}
		return unreadable("The repository", repo);
	}
	const info = repo.value;
	const evidence: Evidence[] = [
		{
			label: "Repository",
			value: info.fullName,
			url: info.htmlUrl,
			source: repo.source,
		},
		{ label: "Visibility", value: info.private ? "private" : "public" },
	];
	if (info.private) {
		return { kind: "notMet", summary: "The repository is private.", evidence };
	}
	if (info.disabled) {
		return { kind: "notMet", summary: "The repository is disabled.", evidence };
	}
	if (info.movedFrom !== undefined) {
		return {
			kind: "met",
			summary: `The repository is public. It has moved from ${info.movedFrom} to ${info.fullName}: update the link.`,
			evidence: [...evidence, { label: "Moved from", value: info.movedFrom }],
		};
	}
	return {
		kind: "met",
		summary: "The repository is public.",
		evidence: info.archived
			? [
					...evidence,
					{ label: "Note", value: "The repository is archived (read only)." },
				]
			: evidence,
	};
};

const shownFiles = 10;

const codeNotEmpty: Check = ({ facts }) => {
	const tree = gathered(facts.tree, "The list of files");
	if (!tree.ok) return unreadable("The list of files", tree);
	const { entries, empty, truncated } = tree.value;
	const content = repositoryContent(tree.value);
	const total: Evidence = {
		label: "Entries in the repository",
		value: String(entries.length),
		url: tree.source.url,
		source: tree.source,
	};
	if (empty) {
		return {
			kind: "notMet",
			summary: "The repository is empty: nothing has been pushed to it.",
			evidence: [total],
		};
	}
	if (content.files.length === 0) {
		if (truncated) return cutListPasses(total, hostName(facts));
		return {
			kind: "notMet",
			summary:
				"Besides the README, license and similar files, the repository holds nothing.",
			evidence: [total],
		};
	}
	const files = content.files.slice(0, shownFiles).join(", ");
	if (!content.recognised && !truncated) {
		return {
			kind: "borderline",
			summary: `The repository has ${content.files.length} files, but none look like source code, a build file or a design file.`,
			evidence: [total, { label: "Files", value: files }],
		};
	}
	const languages = Object.entries(treeRoles(tree.value).sourceFiles)
		.map(([language, count]) => `${language} ${count}`)
		.join(", ");
	return {
		kind: "met",
		summary: `The repository holds ${content.files.length} project files.`,
		evidence: [
			total,
			{ label: "Files", value: files },
			...(languages ? [{ label: "Source files", value: languages }] : []),
		],
	};
};

function cutListPasses(total: Evidence, host: string) {
	return {
		kind: "met" as const,
		summary: `The list of files was cut by ${host} (it is very large), so it could not be checked in full; a repository that large is not empty.`,
		evidence: [total],
	};
}

export const codeChecks: Record<string, Check> = {
	"CODE-URL-VALID": codeUrlValid,
	"CODE-HOST": codeHost,
	"CODE-PUBLIC": codePublic,
	"CODE-NOT-EMPTY": codeNotEmpty,
	"CODE-FULL": codeFull,
};
