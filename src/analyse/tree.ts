import {
	type FileRole,
	generatedScripts,
	ignoredFolders,
	manifestFiles,
	pcbProjectRoles,
	rolePatterns,
	sourceLanguages,
} from "../catalogue/roles.ts";
import type { TreeFacts } from "../model/github.ts";

export type TreeRoles = {
	/** The paths that play each role, as written in the repository. */
	roles: Partial<Record<FileRole, string[]>>;
	manifests: { path: string; language: string }[];
	/** Source files by language, counted by extension. */
	sourceFiles: Record<string, number>;
	/** Paths of git submodules. */
	submodules: string[];
	/** Files, not counting folders, submodules or anything under a folder of other people's code. */
	fileCount: number;
};

/** A path under a folder of other people's code (`node_modules`, `vendor`, a virtual environment). */
export function isIgnoredPath(path: string): boolean {
	return path.split("/").some((part) => ignoredFolders.includes(part));
}

function extensionOf(path: string): string {
	const base = path.slice(path.lastIndexOf("/") + 1);
	const dot = base.lastIndexOf(".");
	return dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
}

function rolesOfPath(lower: string): FileRole[] {
	const found = rolePatterns
		.filter(({ pattern }) => pattern.test(lower))
		.map(({ role }) => role);
	return found.some((role) => pcbProjectRoles.includes(role))
		? [...found, "pcb-project"]
		: found;
}

/** Which files of a repository play which role: bill of materials, PCB project, firmware, manifests, and so on. */
export function treeRoles(tree: TreeFacts): TreeRoles {
	const result: TreeRoles = {
		roles: {},
		manifests: [],
		sourceFiles: {},
		submodules: [],
		fileCount: 0,
	};
	for (const entry of tree.entries) {
		if (entry.type === "commit") {
			result.submodules.push(entry.path);
			continue;
		}
		if (entry.type !== "blob" || isIgnoredPath(entry.path)) continue;
		result.fileCount += 1;
		const lower = entry.path.toLowerCase();
		for (const role of rolesOfPath(lower)) {
			result.roles[role] = [...(result.roles[role] ?? []), entry.path];
		}
		const manifest = manifestFiles.find(({ pattern }) => pattern.test(lower));
		if (manifest) {
			result.manifests.push({ path: entry.path, language: manifest.language });
		}
		const language = sourceLanguages[extensionOf(entry.path)];
		const isGenerated = generatedScripts.includes(
			lower.slice(lower.lastIndexOf("/") + 1),
		);
		if (language && !isGenerated) {
			result.sourceFiles[language] = (result.sourceFiles[language] ?? 0) + 1;
		}
	}
	return result;
}

/**
 * The manifests worth reading to learn what a project depends on: the ones nearest the top of the
 * repository first (a monorepo's packages come after its root), at most `max`.
 */
export function manifestsToRead(roles: TreeRoles, max = 6): string[] {
	const depth = (path: string) => path.split("/").length;
	return [...roles.manifests]
		.sort((a, b) => depth(a.path) - depth(b.path))
		.slice(0, max)
		.map((manifest) => manifest.path);
}
