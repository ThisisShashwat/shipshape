import { findHostEntry } from "../analyse/host.ts";
import { isIgnoredPath } from "../analyse/tree.ts";
import { addressesIn } from "../analyse/video-links.ts";
import { blockCodingFiles } from "../catalogue/eligibility-words.ts";
import {
	blockCodingHosts,
	blockCodingReviewHosts,
	type HostEntry,
} from "../catalogue/hosts.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence } from "../model/outcome.ts";
import type { Check } from "./context.ts";
import { list, readmeOf } from "./readme-text.ts";
import { gathered, unreadable } from "./unreadable.ts";

type Located = { where: string; url: string };

/** Every web address the submission gives: the Playable URL, the README's links and the description's. */
function addressesOf(facts: Facts): Located[] {
	const playable = facts.submission.playableUrl.trim();
	const found: Located[] = [
		...(playable === "" ? [] : [{ where: "Playable URL", url: playable }]),
		...(readmeOf(facts).summary?.links ?? []).map((link) => ({
			where: "README",
			url: link.url,
		})),
		...addressesIn(facts.submission.description ?? "").map((url) => ({
			where: "description",
			url,
		})),
	];
	const seen = new Set<string>();
	return found.filter(({ where, url }) => {
		const key = `${where} ${url}`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}

/** The addresses on one of the host lists, each with the name of the site. */
function linksOn(
	addresses: readonly Located[],
	hosts: readonly HostEntry[],
): (Located & { site: string })[] {
	return addresses.flatMap((address) => {
		try {
			const url = new URL(address.url);
			const entry = findHostEntry(
				{ host: url.hostname, path: url.pathname },
				hosts,
			);
			return entry ? [{ ...address, site: entry.label }] : [];
		} catch {
			return [];
		}
	});
}

const extensionOf = (path: string): string =>
	path.slice(path.lastIndexOf(".") + 1).toLowerCase();

const format: Check = ({ facts }) => {
	const tree = gathered(facts.tree, "The list of files");
	const addresses = addressesOf(facts);
	const files = tree.ok
		? tree.value.entries.filter(
				(entry) =>
					entry.type === "blob" &&
					!isIgnoredPath(entry.path) &&
					blockCodingFiles.includes(extensionOf(entry.path)),
			)
		: [];
	const blocked = linksOn(addresses, blockCodingHosts);
	const review = linksOn(addresses, blockCodingReviewHosts);
	const evidence: Evidence[] = [
		...files.slice(0, 5).map((file) => ({
			label: "Block-coding file",
			value: file.path,
		})),
		...blocked.map((link) => ({
			label: `Link to ${link.site} (${link.where})`,
			value: link.url,
			url: link.url,
		})),
		...review.map((link) => ({
			label: `Link to ${link.site} (${link.where})`,
			value: link.url,
			url: link.url,
		})),
	];
	if (files.length > 0 || blocked.length > 0) {
		const names = [
			...new Set([
				...files.map((file) => `a .${extensionOf(file.path)} file`),
				...blocked.map((link) => `a link to ${link.site}`),
			]),
		];
		return {
			kind: "notMet",
			summary: `The project is in a block-coding format, which is not eligible (${list(names)}). If you believe you have a case for an exception, contact the Quality and Integrity team before submitting.`,
			evidence,
		};
	}
	if (review.length > 0) {
		return {
			kind: "needsPerson",
			summary: `The project links to ${list([...new Set(review.map((link) => link.site))])}, a block editor that also edits text: check that the project is written as text code.`,
			evidence,
		};
	}
	if (!tree.ok) return unreadable("The list of files", tree);
	return {
		kind: "met",
		summary:
			"No block-coding file (.sb3, .sb2, .sb, .mblock, .aia) and no link to a block-coding site was found.",
		evidence: [
			{ label: "Files checked", value: `${tree.value.entries.length} entries` },
		],
	};
};

export const eligibilityFormatChecks: Record<string, Check> = {
	"ELIG-FORMAT": format,
};
