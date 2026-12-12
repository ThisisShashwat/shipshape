import type { FileTexts } from "../model/github.ts";

const jsonGroups = [
	"dependencies",
	"devDependencies",
	"peerDependencies",
	"optionalDependencies",
];

/** The package names a `package.json` lists, lower case. Nothing when the text is not JSON. */
export function packageJsonNames(text: string): string[] {
	try {
		const json = JSON.parse(text) as Record<string, unknown>;
		return jsonGroups
			.map((key) => json[key])
			.flatMap((group) =>
				typeof group === "object" && group !== null ? Object.keys(group) : [],
			)
			.map((name) => name.toLowerCase());
	} catch {
		return [];
	}
}

/** The package names of a `requirements.txt`: the name before any version, extras or marker, lower case. */
export function requirementsNames(text: string): string[] {
	return text.split(/\r?\n/).flatMap((line) => {
		const bare = line.split("#")[0]?.trim() ?? "";
		if (bare === "" || bare.startsWith("-")) return [];
		const name = /^[A-Za-z0-9][A-Za-z0-9._-]*/.exec(bare)?.[0];
		return name ? [name.toLowerCase()] : [];
	});
}

/**
 * The packages a project declares, by name: those of `package.json` and `requirements*.txt` files
 * among the files read. Other manifests are not read for names (their syntax is not worth a parser
 * for one recommended rule), so a project in another language is told by its language instead.
 */
export function declaredPackages(files: FileTexts): string[] {
	const names = Object.entries(files).flatMap(([path, file]) => {
		if (!file.ok) return [];
		const lower = path.toLowerCase();
		if (lower.endsWith("package.json")) return packageJsonNames(file.text);
		if (/(^|\/)requirements[\w.-]*\.txt$/.test(lower)) {
			return requirementsNames(file.text);
		}
		return [];
	});
	return [...new Set(names)];
}
