import {
	declaredCommands,
	hasPackageManifest,
} from "../../analyse/commands.ts";
import { isSameRepository } from "../../analyse/package-links.ts";
import { registryTarget } from "../../analyse/registry-target.ts";
import { packageServices } from "../../catalogue/registry-services.ts";
import { whyText } from "../../catalogue/why-text.ts";
import type { Facts } from "../../model/facts.ts";
import type { Evidence, Outcome } from "../../model/outcome.ts";
import type { RegistryFacts } from "../../model/registry.ts";
import type { UrlClass } from "../../model/url.ts";
import type { Check } from "../context.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import { list } from "../readme-text.ts";
import { desktopBuildOutcome, readReleaseFiles } from "./builds.ts";
import {
	describeLink,
	labelOf,
	notLookedUp,
	readRegistryFact,
	registryEvidence,
} from "./registry.ts";

const packageEvidence = (href: string, link: UrlClass): Evidence[] => [
	{ label: "Playable URL", value: href, url: href },
	{ label: "Package host", value: labelOf(packageServices, link) },
];

// CLI-RELEASE and LIB-RELEASE

const cliRelease: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link, web } = target;
	const href = web.url.href;
	if (link.kind === "package") {
		return {
			kind: "met",
			summary: `The Playable URL is a page on ${labelOf(packageServices, link)}, a package host.`,
			evidence: packageEvidence(href, link),
		};
	}
	if (link.kind === "release") {
		const read = readReleaseFiles(facts, link);
		if ("stop" in read) return read.stop;
		return desktopBuildOutcome(read.files);
	}
	return {
		kind: "notMet",
		summary: `The Playable URL is ${describeLink(link, web.host)}: link the tool's page on a package host (npm, PyPI, crates.io), or a release with a built executable for Windows, macOS or Linux.`,
		evidence: [{ label: "Playable URL", value: href, url: href }],
	};
};

const libRelease: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link, web } = target;
	const href = web.url.href;
	if (link.kind === "package") {
		return {
			kind: "met",
			summary: `The Playable URL is a page on ${labelOf(packageServices, link)}, a package host.`,
			evidence: packageEvidence(href, link),
		};
	}
	return {
		kind: "notMet",
		summary: `The Playable URL is ${describeLink(link, web.host)}, not a package page: a library has to be published to a package host (npm, PyPI, crates.io and the like), and a repository or a release is not enough.`,
		evidence: [{ label: "Playable URL", value: href, url: href }],
	};
};

// PKG-EXISTS and PKG-LINKED

const notAPackagePage: Outcome = {
	kind: "notApplicable",
	summary:
		"The Playable URL is not a package page (CLI-RELEASE and LIB-RELEASE judge the link).",
};

/** The package page of the Playable URL and what its registry said, or the outcome that ends the rule. */
function packageAnswer(
	facts: Facts,
): { stop: Outcome } | { registry: RegistryFacts; label: string } {
	const target = playableTarget(facts);
	if (target.kind !== "web") return { stop: stepAside(target) };
	const { link, web } = target;
	if (link.kind !== "package") return { stop: notAPackagePage };
	const label = labelOf(packageServices, link);
	if (registryTarget(link) === undefined) {
		return { stop: notLookedUp("package", label, web.url.href) };
	}
	const read = readRegistryFact(facts);
	if ("stop" in read) return read;
	return { registry: read.registry, label };
}

const pkgExists: Check = ({ facts }) => {
	const answer = packageAnswer(facts);
	if ("stop" in answer) return answer.stop;
	const { registry, label } = answer;
	const evidence = registryEvidence(registry, facts.registry?.source.url ?? "");
	if (registry.found) {
		return {
			kind: "met",
			summary: `${label} has a package named ${registry.name}.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary: `${label} has no package named ${registry.name}: publish it, or correct the name in the Playable URL.`,
		evidence,
	};
};

const linksText = (links: readonly { field: string; url: string }[]): string =>
	links.length === 0
		? "none"
		: list(links.map((link) => `${link.field}: ${link.url}`));

const pkgLinked: Check = ({ facts }) => {
	const answer = packageAnswer(facts);
	if ("stop" in answer) return answer.stop;
	const { registry } = answer;
	if (!registry.found) {
		return {
			kind: "notApplicable",
			summary: "The package is not there (PKG-EXISTS says so).",
		};
	}
	if (!facts.code.ok) {
		return {
			kind: "notApplicable",
			summary:
				"The Code URL is not a repository link (CODE-URL-VALID says so), so there is nothing to compare the package's links with.",
		};
	}
	const code = facts.code.value;
	const evidence: Evidence[] = [
		{ label: "Code URL", value: code.url, url: code.url },
		{ label: "Links in the package", value: linksText(registry.links) },
	];
	const match = registry.links.find((link) => isSameRepository(link.url, code));
	if (match) {
		return {
			kind: "met",
			summary: `The package's ${match.field} link names this repository, so it is the project's package.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary:
			registry.links.length === 0
				? "The package gives no link to a repository or a homepage, so nothing shows that it is this project's package."
				: "None of the package's links names this repository, so it may not be this project's package.",
		evidence,
	};
};

// CLI-ENTRY

/** The commands the registry lists for a package, when it lists them and the package is there. */
function registryCommands(facts: Facts): string[] | undefined {
	const registry = facts.registry;
	if (!registry?.ok || !registry.value.found) return undefined;
	return registry.value.commands;
}

const cliEntry: Check = ({ facts }) => {
	const found: { source: string; commands: string[] }[] = [];
	const unread: string[] = [];
	let looked = false;

	const published = registryCommands(facts);
	if (published !== undefined) {
		looked = true;
		if (published.length > 0) {
			found.push({ source: "the published package", commands: published });
		}
	} else if (facts.registry && !facts.registry.ok) {
		if (facts.registry.why.reason !== "invalid-link") {
			unread.push(`the registry (${whyText(facts.registry.why)})`);
		}
	}

	const files = facts.files;
	if (files?.ok) {
		looked ||= hasPackageManifest(files.value);
		const tree = facts.tree?.ok ? facts.tree.value : undefined;
		found.push(...declaredCommands(files.value, tree));
	} else if (files && files.why.reason !== "invalid-link") {
		unread.push(`the repository's manifests (${whyText(files.why)})`);
	}

	if (found.length > 0) {
		const names = [...new Set(found.flatMap(({ commands }) => commands))];
		const where = found.map(({ source }) => source);
		return {
			kind: "met",
			summary: `The package declares ${names.length === 1 ? "the command" : "the commands"} ${list(names, 3)} (in ${where.join(" and ")}).`,
			evidence: found.map(({ source, commands }) => ({
				label: `Commands in ${source}`,
				value: list(commands),
			})),
		};
	}
	if (unread.length > 0) {
		return {
			kind: "unavailable",
			why: { reason: "network", detail: unread.join("; ") },
			summary: `Whether the package declares a command could not be told: ${unread.join("; ")} could not be read.`,
			evidence: [{ label: "Not read", value: unread.join("; ") }],
		};
	}
	if (!looked) {
		return {
			kind: "notApplicable",
			summary:
				"There is no package manifest in the repository and the Playable URL is not a package page, so there is nothing to declare a command in.",
		};
	}
	const manifests = facts.files?.ok ? Object.keys(facts.files.value) : [];
	return {
		kind: "notMet",
		summary:
			"No command is declared: add a bin entry to package.json, [project.scripts] to pyproject.toml or a [[bin]] section to Cargo.toml, so that installing the package gives people the command.",
		evidence: [
			{
				label: "Manifests read",
				value: manifests.length > 0 ? list(manifests) : "none",
			},
			{
				label: "Commands the registry lists",
				value: published === undefined ? "not asked" : "none",
			},
		],
	};
};

export const packageChecks: Record<string, Check> = {
	"CLI-RELEASE": cliRelease,
	"LIB-RELEASE": libRelease,
	"PKG-EXISTS": pkgExists,
	"PKG-LINKED": pkgLinked,
	"CLI-ENTRY": cliEntry,
};
