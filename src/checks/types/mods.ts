import { termsIn } from "../../analyse/words.ts";
import { modLoadWords, modrinthStatus } from "../../catalogue/mod-words.ts";
import { isService, modHosts } from "../../catalogue/registry-services.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { Check } from "../context.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import { question } from "../question.ts";
import { englishNote } from "../readme-language.ts";
import { readReadme } from "../readme-read.ts";
import { list } from "../readme-text.ts";
import { standingOf, standingSaid, withStanding } from "../standing-of.ts";
import { describeLink, labelOf, readRegistryFact } from "./registry.ts";

// MOD-PUBLISHED

const hostedElsewhere = (label: string): string =>
	`not applicable (${label} is not Modrinth)`;

function modrinthOutcome(facts: Facts): Outcome {
	const read = readRegistryFact(facts);
	if ("stop" in read) return read.stop;
	const { registry } = read;
	const status = registry.listing;
	const evidence = [
		{ label: "Host matched", value: "Modrinth" },
		{
			label: "Modrinth status",
			value: registry.found
				? `${status ?? "none given"}${registry.projectType ? ` (a ${registry.projectType})` : ""}`
				: `no project named ${registry.name} (a draft or private project looks the same)`,
		},
	];
	if (!registry.found) {
		return {
			kind: "notMet",
			summary: `Modrinth has no public project named ${registry.name}: it is not published yet, or the link is wrong.`,
			evidence,
		};
	}
	if (
		status !== undefined &&
		modrinthStatus.published.some((s) => s === status)
	) {
		return {
			kind: "met",
			summary: `${registry.name} is published on Modrinth (status approved).`,
			evidence,
		};
	}
	if (
		status !== undefined &&
		modrinthStatus.notPublished.some((s) => s === status)
	) {
		return {
			kind: "notMet",
			summary: `${registry.name} is on Modrinth but is not published yet (its status is ${status}): finish the submission and wait for approval.`,
			evidence,
		};
	}
	return {
		kind: "needsPerson",
		summary: `${registry.name} is on Modrinth with the status ${status ?? "unknown"}, which a person has to judge: is it open to everyone?`,
		evidence,
	};
}

const modPublished: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link, web } = target;
	const href = web.url.href;
	if (link.kind === "release") {
		return {
			kind: "notApplicable",
			summary:
				"The Playable URL is a release, the form MOD-FEE-FALLBACK judges, so it is not a page on a mod host for MOD-PUBLISHED to judge.",
		};
	}
	if (link.kind !== "store" || !isService(modHosts, link.service)) {
		return {
			kind: "notMet",
			summary: `The Playable URL is ${describeLink(link, web.host)}, not a page on a mod host: publish the mod or plugin on Modrinth, CurseForge, the VS Code Marketplace or the like, and link its public page.`,
			evidence: [{ label: "Playable URL", value: href, url: href }],
		};
	}
	if (link.service === "modrinth") return modrinthOutcome(facts);
	const label = labelOf(modHosts, link);
	const rows: [string, string][] = [
		["Host matched", label],
		["Modrinth status", hostedElsewhere(label)],
	];
	const standing = standingOf(facts, facts.submission.playableUrl);
	if (standing?.ok) {
		const { state, said } = standing.value;
		const evidence = withStanding(rows, "What the host said", standing);
		return state === "open"
			? {
					kind: "met",
					summary: `The mod or plugin is published on ${label}: ${said}.`,
					evidence,
				}
			: {
					kind: "notMet",
					summary: `The mod or plugin is not available on ${label}: ${said}. Publish it and link its public page, or correct the link.`,
					evidence,
				};
	}
	return question(
		`Is the mod or plugin published and open to everyone on ${label}?`,
		[...rows, ["What the host said", standingSaid(standing)]],
		{ at: 0, address: href },
	);
};

// MOD-FEE-FALLBACK

const modFeeFallback: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	if (target.link.kind !== "release") {
		return {
			kind: "notApplicable",
			summary:
				"The Playable URL is not a release, so no built file stands in for publishing (MOD-PUBLISHED judges a mod host's page).",
		};
	}
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const steps = termsIn(read.readme.text, modLoadWords);
	const note = englishNote(facts);
	return question(
		steps.length > 0
			? "Does the platform charge a fee to publish (which one), and do the steps load the mod?"
			: `Does the platform charge a fee to publish (which one)? The README shows no steps for loading the mod${note === "" ? ": add them." : `.${note}`}`,
		[["Load steps found", steps.length > 0 ? list(steps) : "none"]],
	);
};

export const modChecks: Record<string, Check> = {
	"MOD-PUBLISHED": modPublished,
	"MOD-FEE-FALLBACK": modFeeFallback,
};
