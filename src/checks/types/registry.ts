import type { PublishingService } from "../../catalogue/registry-services.ts";
import { serviceLabel } from "../../catalogue/registry-services.ts";
import { whyText } from "../../catalogue/why-text.ts";
import type { Facts } from "../../model/facts.ts";
import type { Evidence, Outcome } from "../../model/outcome.ts";
import type { RegistryFacts } from "../../model/registry.ts";
import type { UrlClass } from "../../model/url.ts";
import { gathered, unreadable } from "../unreadable.ts";

/**
 * The registry's answer, or the outcome that ends the rule when it could not be read (a browser
 * that may not read the site, a rate limit, a timeout). A package, add-on, mod or image that the
 * registry says is not there is an answer, not a failure to read.
 */
export function readRegistryFact(
	facts: Facts,
): { registry: RegistryFacts } | { stop: Outcome } {
	const fact = gathered(facts.registry, "The registry");
	if (!fact.ok) return { stop: unreadable("The registry", fact) };
	return { registry: fact.value };
}

/** What a link is, in a phrase, for a summary that says why it is not the form a rule wants. */
export function describeLink(link: UrlClass, host: string): string {
	switch (link.kind) {
		case "release":
			return "a releases page";
		case "repo":
			return "a repository page";
		case "hosted":
			return `a web page on ${host}`;
		case "store":
			return `a ${link.service ?? "store"} listing`;
		case "video":
			return "a video";
		case "invite":
			return "an invite link";
		case "test-release":
			return "a test release link";
		case "notebook":
			return "a hosted notebook";
		case "package":
			return `a ${link.service ?? "package"} page`;
		case "unknown":
			return `a link to ${host}`;
	}
}

/** What the person calls the service a link belongs to, from the catalogue list, or the service's own slug. */
export const labelOf = (
	list: readonly PublishingService[],
	link: UrlClass,
): string => serviceLabel(list, link.service) ?? link.service ?? link.host;

/**
 * The outcome for a link to a registry or store that shipshape has no reader for: it cannot say
 * whether the entry exists, and says so, so a person opens the link. Never a pass.
 */
export function notLookedUp(
	what: string,
	label: string,
	href: string,
): Outcome {
	return {
		kind: "unavailable",
		why: {
			reason: "invalid-link",
			detail: `shipshape does not look up ${what} on ${label}`,
		},
		summary: `The ${what} is on ${label}, which shipshape does not look up: open the link and check that it is there and public.`,
		evidence: [{ label: "Playable URL", value: href, url: href }],
	};
}

/** The evidence of a registry answer: which registry, what it said, and the page to open. */
export function registryEvidence(
	registry: RegistryFacts,
	page: string,
): Evidence[] {
	return [
		{
			label: "Registry answer",
			value: `${registry.service} answered ${registry.status} for ${registry.name}`,
			url: page,
		},
	];
}

/** Why a registry could not be read, in a phrase, for the evidence of a rule that asks a question anyway. */
export const notReadText = (facts: Facts): string => {
	const fact = facts.registry;
	if (fact === undefined) return "not read";
	return fact.ok ? "read" : `not read (${whyText(fact.why)})`;
};
