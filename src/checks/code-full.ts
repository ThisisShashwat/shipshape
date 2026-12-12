import { treeRoles } from "../analyse/tree.ts";
import { parseCodeUrl } from "../analyse/url.ts";
import { whyText } from "../catalogue/why-text.ts";
import type { Submodule } from "../model/github.ts";
import type { Evidence } from "../model/outcome.ts";
import type { Check } from "./context.ts";
import { counted } from "./text.ts";
import { gathered, unreadable } from "./unreadable.ts";

const linksShown = 5;

/** What shows that a submodule cannot be fetched by anyone else, or null when it can (or this is not known). */
function submoduleProblem(submodule: Submodule): string | null {
	if (submodule.url === undefined) {
		return "its address is not in .gitmodules, so nobody else can fetch it";
	}
	const repo = submodule.repo;
	if (!repo) return null;
	if (!repo.ok) {
		return repo.why.reason === "not-found" || repo.why.reason === "forbidden"
			? "the repository is private or does not exist"
			: null;
	}
	if (repo.value.private || repo.value.disabled) {
		return "the repository is private or disabled";
	}
	return null;
}

function submoduleLine(submodule: Submodule): string {
	const where = submodule.url ?? "no address";
	const problem = submoduleProblem(submodule);
	if (problem) return `${submodule.path} (${where}): ${problem}`;
	if (!submodule.repo) {
		return `${submodule.path} (${where}): not checked, it is not on GitHub or beyond the first few`;
	}
	if (submodule.repo.ok) return `${submodule.path} (${where}): public`;
	return `${submodule.path} (${where}): could not be checked, ${whyText(submodule.repo.why)}`;
}

/** Links in the README to repositories other than this one, as `owner/name`. */
function otherRepositories(
	links: readonly { url: string }[],
	own: string | undefined,
): string[] {
	const found = new Set<string>();
	for (const link of links) {
		const parsed = parseCodeUrl(link.url);
		if (!parsed.ok || parsed.value.provider === "other") continue;
		const name = `${parsed.value.owner}/${parsed.value.name}`;
		if (name.toLowerCase() !== own?.toLowerCase()) found.add(name);
	}
	return [...found];
}

export const codeFull: Check = ({ facts }) => {
	const repo = gathered(facts.repo, "The repository");
	if (!repo.ok) return unreadable("The repository", repo);
	const tree = gathered(facts.tree, "The list of files");
	if (!tree.ok) return unreadable("The list of files", tree);
	const languages = gathered(facts.languages, "The languages");
	const readme = gathered(facts.readme, "The README");
	const submodules = gathered(facts.submodules, "The submodules");

	const files = treeRoles(tree.value).sourceFiles;
	const byCount = Object.entries(files)
		.map(([language, count]) => `${language} ${count}`)
		.join(", ");
	const total = Object.values(files).reduce((sum, count) => sum + count, 0);
	const bytes = languages.ok ? Object.entries(languages.value) : [];
	const all = bytes.reduce((sum, [, size]) => sum + size, 0);
	const bySize = bytes
		.sort(([, a], [, b]) => b - a)
		.slice(0, 4)
		.map(([language, size]) => `${language} ${Math.round((size / all) * 100)}%`)
		.join(", ");
	const own = repo.value.fullName;
	const links = readme.ok
		? otherRepositories(readme.value.summary.links, own)
		: undefined;
	const listed = submodules.ok ? submodules.value : [];

	const evidence: Evidence[] = [
		{
			label: "Source files by language",
			value:
				(byCount || "none found") +
				(bySize ? ` (by size: ${bySize})` : "") +
				(tree.value.truncated ? " (the file list was cut)" : ""),
			url: tree.source.url,
			source: tree.source,
		},
		{
			label: "Submodules and whether each is public",
			value: submodules.ok
				? listed.map(submoduleLine).join("\n") || "none"
				: `could not be read: ${whyText(submodules.why)}`,
		},
		{
			label: "Links to other repositories in the README",
			value:
				links === undefined
					? "the README could not be read"
					: links.length === 0
						? "none"
						: links.slice(0, linksShown).join(", ") +
							(links.length > linksShown
								? ` and ${links.length - linksShown} more`
								: ""),
		},
	];

	const broken = listed.filter((submodule) => submoduleProblem(submodule));
	if (broken.length > 0) {
		const first = broken[0];
		return {
			kind: "notMet",
			summary: `A git submodule cannot be fetched by anyone else: ${first ? submoduleLine(first) : ""}${broken.length > 1 ? ` (and ${broken.length - 1} more)` : ""}.`,
			evidence,
		};
	}
	return {
		kind: "needsPerson",
		summary: `The repository has ${counted(total, "source file")} and ${counted(listed.length, "git submodule")}. Is all of the project's code in this repository, with nothing important kept elsewhere or private?`,
		evidence,
	};
};
