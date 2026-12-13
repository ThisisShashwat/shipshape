import { classifyLicense } from "../analyse/license.ts";
import { firstLines, readLicenseText } from "../analyse/license-text.ts";
import { licenseLinksIn } from "../analyse/readme-license-links.ts";
import { treeRoles } from "../analyse/tree.ts";
import type { Fact } from "../model/fact.ts";
import type { Evidence, Outcome } from "../model/outcome.ts";
import type { Check } from "./context.ts";
import { hostName, hostNamesLicense } from "./host-name.ts";
import { list } from "./readme-text.ts";
import { gathered, unreadable } from "./unreadable.ts";

/** The address of a file in the repository on GitHub, for an evidence link. */
const fileLink = (htmlUrl: string, branch: string, path: string) =>
	`${htmlUrl}/blob/${branch}/${path}`;

const licPresent: Check = ({ facts }) => {
	const host = hostName(facts);
	const repo = gathered(facts.repo, "The repository");
	const tree = gathered(facts.tree, "The list of files");
	const id = repo.ok ? repo.value.license : undefined;
	const files = tree.ok ? (treeRoles(tree.value).roles.license ?? []) : [];
	if (id !== undefined || files.length > 0) {
		const info = repo.ok ? repo.value : undefined;
		const evidence: Evidence[] = [
			...(id ? [{ label: "License", value: id, source: repo.source }] : []),
			...files.map((path) => ({
				label: "License file",
				value: path,
				...(info
					? { url: fileLink(info.htmlUrl, info.defaultBranch, path) }
					: {}),
			})),
		];
		return {
			kind: "met",
			summary: id
				? `The repository has a license (${id}).`
				: "The repository has a license file.",
			evidence,
		};
	}
	// Nothing found, but GitHub's own answer or the file list could not be read, so a license may exist.
	if (!repo.ok) return unreadable("The repository", repo);
	if (!tree.ok) return unreadable("The list of files", tree);
	// Nothing is in the file list, so a license file the README links to is a link that leads nowhere.
	const linked = licenseLinksIn(
		facts.readme?.ok ? facts.readme.value.summary.links : [],
	);
	return {
		kind: "notMet",
		summary:
			linked.length === 0
				? "The repository has no license. That is not required, but a license tells others what they may do with the code."
				: `The repository has no license file, though the README links to ${list(linked, 2)}: that link leads nowhere. A license is not required, but if the README points to one, the file has to be in the repository.`,
		evidence: [
			{
				label: "License",
				value: `none found (${hostNamesLicense(facts) ? `${host} detected none and ` : ""}there is no LICENSE file)`,
				source: repo.source,
			},
			...(linked.length === 0
				? []
				: [
						{
							label: "License file the README links to",
							value: `${list(linked)} (the repository has no such file)`,
						},
					]),
		],
	};
};

const licOpen: Check = ({ facts }) => {
	const host = hostName(facts);
	const repo = gathered(facts.repo, "The repository");
	if (!repo.ok) return unreadable("The repository", repo);
	const { license: id, htmlUrl, defaultBranch } = repo.value;
	if (id !== undefined) return openOrNot(id, repo);
	const tree = gathered(facts.tree, "The list of files");
	if (!tree.ok) return unreadable("The list of files", tree);
	const file = treeRoles(tree.value).roles.license?.[0];
	if (file === undefined) {
		return {
			kind: "notApplicable",
			summary:
				"The repository has no license. The guidelines do not require one, so there is nothing to judge.",
		};
	}
	const url = fileLink(htmlUrl, defaultBranch, file);
	const text = facts.licenseText?.ok
		? facts.licenseText.value[file]
		: undefined;
	const named = hostNamesLicense(facts);
	if (text?.ok) {
		return openByText(file, url, text.text, text.truncated, host, named);
	}
	return {
		kind: "borderline",
		summary: `There is a license file (${file}), but ${notTold(host, named)}. Open it and check that it lets others view and modify the code.`,
		evidence: [{ label: "License file", value: file, url }],
	};
};

/** Why the host's word on a license file is missing: it tried and could not tell, or its answer has no license field (Codeberg's). */
const notTold = (host: string, named: boolean): string =>
	named
		? `${host} could not tell which license it is`
		: `${host} does not name licenses`;

/** The license the host could not name, judged by the plain phrases of the file's own text. */
function openByText(
	file: string,
	url: string,
	text: string,
	truncated: boolean,
	host: string,
	named: boolean,
): Outcome {
	const { kind, phrase } = readLicenseText(text, truncated);
	const evidence: Evidence[] = [
		{ label: "License file", value: file, url },
		{
			label: "First lines of the file",
			value: firstLines(text) || "the file is empty",
		},
		...(phrase
			? [{ label: "Words that decided it", value: `"${phrase}"` }]
			: []),
	];
	switch (kind) {
		case "open":
			return {
				kind: "met",
				summary: `The text of ${file} lets others use and change the code (it says "${phrase}").${named ? ` ${host} does not recognise it as a standard license.` : ""}`,
				evidence,
			};
		case "no-derivatives":
			return {
				kind: "notMet",
				summary: `The text of ${file} does not let others change the code (it says "${phrase}").`,
				evidence,
			};
		case "all-rights-reserved":
			return {
				kind: "notMet",
				summary: `The text of ${file} reserves all rights and grants none ("${phrase}"): others may not copy or change the code.`,
				evidence,
			};
		case "non-commercial":
			return {
				kind: "borderline",
				summary: `The text of ${file} forbids commercial use (it says "${phrase}"), so it is not open source by the usual definition. It may still let others view and modify the code.`,
				evidence,
			};
		case "unclear":
			return {
				kind: "borderline",
				summary: `There is a license file (${file}), but ${notTold(host, named)}, and its text has no plain sentence about using or changing the code. Open it and check that it lets others view and modify the code.`,
				evidence,
			};
	}
}

function openOrNot(
	id: string,
	repo: Extract<Fact<unknown>, { ok: true }>,
): Outcome {
	const evidence: Evidence[] = [
		{ label: "License", value: id, source: repo.source },
	];
	switch (classifyLicense(id)) {
		case "open":
			return {
				kind: "met",
				summary: `The license (${id}) lets others view and modify the code.`,
				evidence,
			};
		case "no-derivatives":
			return {
				kind: "notMet",
				summary: `The license (${id}) does not let others share a changed version of the code.`,
				evidence,
			};
		case "non-commercial":
			return {
				kind: "borderline",
				summary: `The license (${id}) forbids commercial use, so it is not open source by the usual definition. It does let others view and modify the code.`,
				evidence,
			};
		case "unknown":
			return {
				kind: "borderline",
				summary: `shipshape does not know the license ${id}. Check that it lets others view and modify the code.`,
				evidence,
			};
	}
}

const licCredit: Check = ({ facts }) => {
	const repo = gathered(facts.repo, "The repository");
	const readme = gathered(facts.readme, "The README");
	const tree = gathered(facts.tree, "The list of files");
	const forkOf = repo.ok ? repo.value.forkOf : undefined;
	const templateOf = repo.ok ? repo.value.templateOf : undefined;
	const summary = readme.ok ? readme.value.summary : undefined;
	const origin = summary?.mentions.origin ?? [];
	if (forkOf === undefined && templateOf === undefined && origin.length === 0) {
		if (!repo.ok) return unreadable("The repository", repo);
		// A repository with no README simply has no wording to find.
		if (!readme.ok && readme.why.reason !== "not-found") {
			return unreadable("The README", readme);
		}
		return {
			kind: "notApplicable",
			summary:
				'No fork, template or "based on" wording was found, so there is nothing to credit.',
		};
	}
	const credits = (summary?.sections ?? [])
		.filter((section) => section.kinds.includes("credits"))
		.map((section) => `a "${section.heading}" section`);
	const readmeFound = [
		...(origin.length > 0 ? [`says "${origin.join('", "')}"`] : []),
		...credits.map((text) => `has ${text}`),
	];
	const notices = tree.ok
		? (treeRoles(tree.value).roles.notice ?? [])
		: undefined;
	return {
		kind: "needsPerson",
		summary:
			"The project shows signs of building on someone else's work. Does it follow that work's license and credit it?",
		evidence: [
			{ label: "Fork parent", value: forkOf ?? "none" },
			{ label: "Template origin", value: templateOf ?? "none" },
			{
				label: "README credits",
				value:
					readmeFound.length > 0
						? `The README ${readmeFound.join(" and ")}`
						: "none",
			},
			{
				label: "A NOTICE file",
				value:
					notices === undefined ? "not read" : notices.join(", ") || "none",
			},
		],
	};
};

export const licenseChecks: Record<string, Check> = {
	"LIC-PRESENT": licPresent,
	"LIC-OPEN": licOpen,
	"LIC-CREDIT": licCredit,
};
