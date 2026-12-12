import type { ReadmeSummary } from "../model/readme.ts";
import type { UrlClass } from "../model/url.ts";

/** What a registry link is about, as a command calls it: the names it may go by, and what to call the thing. */
type Named = { noun: "package" | "image"; names: string[]; service: string };

/** Package registries whose names a command does not write as the link does (Maven's `group:artifact` in an XML file). */
const notNamedInCommands = new Set(["maven"]);

const imageServices = new Set(["docker-hub", "ghcr"]);

/** The package or image a link to a registry is about, or nothing for any other link. */
function namedBy(link: UrlClass): Named | undefined {
	const { name, namespace } = link.ids;
	if (name === undefined || link.service === undefined) return undefined;
	const { service } = link;
	if (link.kind === "package" && !notNamedInCommands.has(service)) {
		const full = namespace === undefined ? name : `${namespace}/${name}`;
		return { noun: "package", names: [full], service };
	}
	if (link.kind === "store" && imageServices.has(service)) {
		// An official Docker image has no namespace in a command: `docker pull nginx`.
		const names =
			namespace === undefined
				? [name]
				: namespace === "library"
					? [name, `library/${name}`]
					: [`${namespace}/${name}`];
		return { noun: "image", names, service };
	}
	return undefined;
}

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A name as it stands in a command: not part of a longer name (so `my-tool` is not `tool`, and
 * `a/tool` is not `tool`), with an optional registry host before it (`ghcr.io/owner/name`), and a
 * version or tag after it (`name@1.2`, `name:latest`, `name==1.2`) allowed. PyPI treats `-`, `_`
 * and `.` as one, and ignores case.
 */
function patternFor(name: string, service: string): RegExp {
	const body =
		service === "pypi"
			? literal(name).replace(/(?:\\\.|-|_)+/g, "[-_.]+")
			: literal(name);
	return new RegExp(
		`(?<![\\w.@/-])(?:(?:[\\w-]+\\.)+[\\w-]+/)?${body}(?![\\w-]|\\.\\w|/)`,
		"i",
	);
}

const longestLine = 120;

/** The command lines of a README, in code blocks of any language and in running text: one line each. */
function commandsOf(summary: ReadmeSummary): string[] {
	return [
		...summary.codeBlocks.flatMap((block) => block.text.split(/\r?\n/)),
		...summary.inlineCommands.setup,
		...summary.inlineCommands.run,
	]
		.map((line) => line.trim())
		.filter((line) => line !== "");
}

/**
 * The first command or line of code in a README that names the package or image a link to a
 * registry (npm, PyPI, crates.io, Packagist, Docker Hub and the rest of the link catalogue) is about:
 * `pip install name`, `docker run owner/name:latest`. Names in running text do not count, and a link
 * to any other kind of page has nothing to find. What it found is cut to a line's length.
 */
export function namedInCommand(
	link: UrlClass,
	summary: ReadmeSummary,
): { noun: Named["noun"]; line: string } | undefined {
	const named = namedBy(link);
	if (named === undefined) return undefined;
	const patterns = named.names.map((name) => patternFor(name, named.service));
	const line = commandsOf(summary).find((text) =>
		patterns.some((pattern) => pattern.test(text)),
	);
	if (line === undefined) return undefined;
	return {
		noun: named.noun,
		line:
			line.length > longestLine ? `${line.slice(0, longestLine - 1)}…` : line,
	};
}
