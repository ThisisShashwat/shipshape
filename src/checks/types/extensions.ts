import { linksOnServices } from "../../analyse/link-services.ts";
import { isChromeExtensionId } from "../../analyse/package-links.ts";
import { summariseReadme } from "../../analyse/readme.ts";
import { termsIn } from "../../analyse/words.ts";
import {
	extensionLoadWords,
	extensionProofWords,
	proofImagePattern,
} from "../../catalogue/extension-words.ts";
import {
	extensionStores,
	isService,
} from "../../catalogue/registry-services.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { RegistryFacts } from "../../model/registry.ts";
import type { Check } from "../context.ts";
import { readDocs } from "../docs-read.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import { question } from "../question.ts";
import { unreadableLanguageOf } from "../readme-language.ts";
import { readReadme } from "../readme-read.ts";
import { list } from "../readme-text.ts";
import { standingOf, standingSaid, withStanding } from "../standing-of.ts";
import { statusText } from "./probe-text.ts";
import { describeLink, labelOf, readRegistryFact } from "./registry.ts";

const releaseForm: Outcome = {
	kind: "notApplicable",
	summary:
		"The Playable URL is a release, the form EXT-PENDING judges, so it is not a store listing for EXT-STORE to judge.",
};

/** The Firefox add-on API's answer as the rule's four pieces of evidence, in the order of its question. */
function firefoxRows(
	store: string,
	slug: string,
	registry: RegistryFacts,
): [string, string][] {
	const status = registry.found
		? `${registry.listing ?? "no status given"}${registry.disabled ? ", disabled" : ""}`
		: registry.status === 404
			? "not found"
			: `not public (the API wanted a sign-in: ${registry.status})`;
	return [
		["Store", store],
		["Id shape", `add-on slug ${slug}`],
		["Firefox add-on status", status],
		["HTTP status", `the add-ons API answered ${registry.status}`],
	];
}

function firefoxOutcome(facts: Facts, slug: string, store: string): Outcome {
	const read = readRegistryFact(facts);
	if ("stop" in read) return read.stop;
	const { registry } = read;
	const evidence = firefoxRows(store, slug, registry).map(([label, value]) => ({
		label,
		value,
	}));
	if (!registry.found) {
		return {
			kind: "notMet",
			summary:
				registry.status === 404
					? `Firefox Add-ons has no add-on named ${slug}: publish it, or correct the link.`
					: `The add-on ${slug} is not public (Firefox Add-ons asks for a sign-in to see it): a reviewer cannot open it. Publish it as a listed add-on.`,
			evidence,
		};
	}
	if (registry.listing === "public" && registry.disabled !== true) {
		return {
			kind: "met",
			summary: `${slug} is a public add-on on Firefox Add-ons.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary: `The add-on ${slug} is on Firefox Add-ons but is ${registry.disabled ? "disabled" : `not public (its status is ${registry.listing ?? "unknown"})`}.`,
		evidence,
	};
}

const extStore: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link, web } = target;
	const href = web.url.href;
	if (link.kind === "release") return releaseForm;
	if (link.kind !== "store" || !isService(extensionStores, link.service)) {
		return {
			kind: "notMet",
			summary: `The Playable URL is ${describeLink(link, web.host)}, not a store listing: publish the extension to the Firefox Add-ons store or the Chrome Web Store and link its public page.`,
			evidence: [{ label: "Playable URL", value: href, url: href }],
		};
	}
	const store = labelOf(extensionStores, link);
	if (link.service === "firefox-addons") {
		return firefoxOutcome(facts, link.ids.slug ?? "", store);
	}
	const id = link.ids.extensionId;
	const shape = isChromeExtensionId(id);
	if (link.service === "chrome-web-store" && !shape) {
		return {
			kind: "notMet",
			summary: `The Chrome Web Store link has no valid extension id (32 letters from a to p), so it opens no listing: copy the listing's address from the store.`,
			evidence: [
				{ label: "Store", value: store },
				{
					label: "Id shape",
					value: `${id ?? "none"} is not 32 letters from a to p`,
				},
			],
		};
	}
	const rows: [string, string][] = [
		["Store", store],
		["Id shape", shape ? "a valid extension id" : "not checked"],
		["Firefox add-on status", "not applicable (not a Firefox listing)"],
		["HTTP status", statusText(facts.playable)],
	];
	const standing = standingOf(facts, facts.submission.playableUrl);
	if (standing?.ok) {
		const { state, said } = standing.value;
		const evidence = withStanding(rows, "What the store said", standing);
		return state === "open"
			? {
					kind: "met",
					summary: `The extension's listing is live and public: ${said}.`,
					evidence,
				}
			: {
					kind: "notMet",
					summary: `The extension's listing is not available: ${said}. Publish it in the store and link its public page, or correct the link.`,
					evidence,
				};
	}
	return question(
		link.service === "chrome-web-store"
			? "Is the extension's listing on the Chrome Web Store live and public?"
			: `Is the extension's listing live and public? (The guidelines name Firefox Add-ons and the Chrome Web Store; this is ${store}.)`,
		[...rows, ["What the store said", standingSaid(standing)]],
		{ at: 0, address: href },
	);
};

// EXT-PENDING

const extPending: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	if (target.link.kind !== "release") {
		return {
			kind: "notApplicable",
			summary:
				"The Playable URL is not a release, so the extension is not waiting in a store's review (EXT-STORE judges a store link).",
		};
	}
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const { text, summary } = read.readme;
	const loadSteps = termsIn(text, extensionLoadWords);
	const proofWords = termsIn(text, extensionProofWords);
	const proofImages = summary.images
		.filter(
			(image) =>
				!image.badge && proofImagePattern.test(`${image.alt} ${image.src}`),
		)
		.map((image) => image.src);
	const proof = [...proofWords, ...proofImages.map((src) => `picture ${src}`)];
	const rows: [string, string][] = [
		["Proof words or images found", proof.length > 0 ? list(proof) : "none"],
		["Load steps found", loadSteps.length > 0 ? list(loadSteps) : "none"],
	];
	if (loadSteps.length === 0) {
		const shown = rows.map(([label, value]) => ({ label, value }));
		// The load-step words are English: a README in another language may give the steps in its own.
		return (
			unreadableLanguageOf(
				facts,
				"words about loading the extension (chrome://extensions, developer mode, Load unpacked, about:debugging)",
				shown,
			) ?? {
				kind: "notMet",
				summary:
					"The extension is a release but the README does not say how to load it: add the steps (open chrome://extensions, turn on developer mode, choose Load unpacked, or about:debugging in Firefox).",
				evidence: shown,
			}
		);
	}
	return question(
		proof.length > 0
			? "Is the extension really in a store's review, with the proof in the repository?"
			: "Is the extension in a store's review? The README shows no proof: add words about the submission or a picture of the store dashboard.",
		rows,
	);
};

// EXT-STORE-LINKS

const extStoreLinks: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	if (target.link.kind === "release") {
		return {
			kind: "notApplicable",
			summary:
				"The Playable URL is a release: the extension is waiting for a store's approval (EXT-PENDING), and its store links come after it.",
		};
	}
	const read = readReadme(facts);
	if ("stop" in read) return read.stop;
	const inReadme = linksOnServices(
		read.readme.summary.links.map((link) => link.url),
		extensionStores,
	);
	const docs = readDocs(facts);
	const inDocs = linksOnServices(
		docs.files.flatMap((file) =>
			summariseReadme(file.text).links.map((link) => link.url),
		),
		extensionStores,
	);
	const linksText = (links: typeof inReadme) =>
		links.length > 0 ? list(links.map((link) => link.url)) : "none";
	const evidence = [
		{ label: "Store links in the README", value: linksText(inReadme) },
		...(docs.files.length > 0
			? [
					{
						label: "Store links in the docs files",
						value: `${linksText(inDocs)} (read: ${list(docs.files.map((file) => file.path))})`,
					},
				]
			: []),
	];
	const found = inReadme.length > 0 ? inReadme : inDocs;
	if (found.length > 0) {
		const where = inReadme.length > 0 ? "The README" : "A docs file";
		return {
			kind: "met",
			summary: `${where} links the store listing (${list(
				found.map((link) => link.label),
				3,
			)}).`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary:
			"The README has no link to the extension's store listing: add it, so people can install the extension from the store.",
		evidence,
	};
};

export const extensionChecks: Record<string, Check> = {
	"EXT-STORE": extStore,
	"EXT-PENDING": extPending,
	"EXT-STORE-LINKS": extStoreLinks,
};
