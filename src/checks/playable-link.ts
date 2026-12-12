import { findHostEntry, isNonPublicHost } from "../analyse/host.ts";
import { decodedPath, parseCodeUrl } from "../analyse/url.ts";
import { ephemeralHosts, notebookHosts } from "../catalogue/hosts.ts";
import {
	acceptedForms,
	formNames,
	videoAllowedTypes,
} from "../catalogue/play-forms.ts";
import type { Facts } from "../model/facts.ts";
import type { Evidence } from "../model/outcome.ts";
import type { ProjectType } from "../model/project-type.ts";
import type { UrlKind } from "../model/url.ts";
import type { Check } from "./context.ts";
import {
	type PlayableTarget,
	playableTarget,
	stepAside,
} from "./playable-url.ts";
import { excerpt } from "./text.ts";

const linkEvidence = (facts: Facts): Evidence => ({
	label: "Playable URL",
	value: excerpt(facts.submission.playableUrl),
	url: facts.submission.playableUrl.trim(),
});

const hostEvidence = (host: string): Evidence => ({
	label: "Host",
	value: host,
});

/** A rule that reads only the link's address: it needs a web link, and steps aside when there is none. */
function onWebLink(
	judge: (
		facts: Facts,
		target: Extract<PlayableTarget, { kind: "web" }>,
	) => ReturnType<Check>,
): Check {
	return ({ facts }) => {
		const target = playableTarget(facts);
		if (target.kind !== "web") return stepAside(target);
		return judge(facts, target);
	};
}

const playUrlValid: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind === "empty") return stepAside(target);
	if (target.kind === "invalid") {
		const wording = {
			"not-a-url": "The Playable URL is not a web link.",
			"missing-scheme": "The Playable URL has no https:// in front of it.",
			"unsupported-scheme":
				"The Playable URL does not start with http:// or https://, so nobody can open it as a web link.",
			empty: "No Playable URL was given.",
		}[target.problem];
		return {
			kind: "notMet",
			summary: wording,
			evidence: [
				linkEvidence(facts),
				...(target.suggestion
					? [{ label: "Did you mean", value: target.suggestion }]
					: []),
			],
		};
	}
	if (target.web.scheme === "http") {
		return {
			kind: "borderline",
			summary:
				"The Playable URL starts with http://. Use https:// so that browsers open it without a warning.",
			evidence: [linkEvidence(facts)],
		};
	}
	return {
		kind: "met",
		summary: "The Playable URL is a well-formed https link.",
		evidence: [linkEvidence(facts)],
	};
};

const playNotLocal: Check = onWebLink((facts, { web }) => {
	if (isNonPublicHost(web.host)) {
		return {
			kind: "notMet",
			summary: `${web.host} is a local or private address: it only works on your own computer or network, so a reviewer cannot open it.`,
			evidence: [linkEvidence(facts), hostEvidence(web.host)],
		};
	}
	return {
		kind: "met",
		summary: `${web.host} is a public address.`,
		evidence: [hostEvidence(web.host)],
	};
});

const hostWebEphemeral: Check = onWebLink((facts, { web }) => {
	const entry = findHostEntry(
		{ host: web.host, path: decodedPath(web.url) },
		ephemeralHosts,
	);
	if (entry) {
		return {
			kind: "notMet",
			summary: `${web.host} is a ${entry.label} address: it stops working when the session that made it ends.`,
			evidence: [linkEvidence(facts), hostEvidence(web.host)],
		};
	}
	return {
		kind: "met",
		summary: `${web.host} is not a tunnel or a development preview address.`,
		evidence: [hostEvidence(web.host)],
	};
});

const hostNotebook: Check = onWebLink((facts, { web, link }) => {
	const entry = findHostEntry(
		{ host: web.host, path: decodedPath(web.url) },
		notebookHosts,
	);
	if (entry || link.kind === "notebook") {
		return {
			kind: "notMet",
			summary: `The Playable URL is a hosted notebook (${entry?.label ?? web.host}): a development tool, not something a reviewer can simply use.`,
			evidence: [linkEvidence(facts), hostEvidence(web.host)],
		};
	}
	return {
		kind: "met",
		summary: "The Playable URL is not a hosted notebook.",
		evidence: [hostEvidence(web.host)],
	};
});

const sameRepository = (a: string, b: string) =>
	a.toLowerCase() === b.toLowerCase();

const playNotRepo: Check = onWebLink((facts, { web }) => {
	const types = facts.types.chosen;
	if (types.length > 0 && types.every((type) => type === "contribution")) {
		return {
			kind: "notApplicable",
			summary:
				"A contribution links to the pull request as its Code URL and to the live project as its Playable URL: this rule is not applied.",
		};
	}
	const playable = parseCodeUrl(web.url.href);
	const sameAddress =
		playable.ok &&
		facts.code.ok &&
		playable.value.provider === facts.code.value.provider &&
		sameRepository(playable.value.owner, facts.code.value.owner) &&
		sameRepository(playable.value.name, facts.code.value.name);
	const evidence = [
		linkEvidence(facts),
		{ label: "Code URL", value: excerpt(facts.submission.codeUrl) },
	];
	if (sameAddress) {
		return {
			kind: "notMet",
			summary:
				"The Playable URL is a page of the project's own repository. A link to the source is not a way to try the project.",
			evidence,
		};
	}
	return {
		kind: "met",
		summary: "The Playable URL is not a page of the project's repository.",
		evidence,
	};
});

/** The forms the chosen types accept, in the order of the table, without repeats. */
function acceptedFor(
	types: readonly ProjectType[],
	link: { kind: UrlKind; service?: string },
): {
	accepted: boolean;
	forms: UrlKind[];
} {
	const forms = new Set<UrlKind>();
	let accepted = false;
	for (const type of types) {
		const rule = acceptedForms[type];
		for (const kind of rule.kinds) forms.add(kind);
		const fits =
			rule.kinds.includes(link.kind) &&
			(link.kind !== "hosted" ||
				rule.hostedServices === undefined ||
				(link.service !== undefined &&
					rule.hostedServices.includes(link.service)));
		if (fits) accepted = true;
	}
	return { accepted, forms: [...forms] };
}

const playForm: Check = onWebLink((facts, { link }) => {
	const types = facts.types.chosen;
	if (types.length === 0) {
		return {
			kind: "notApplicable",
			summary:
				"The project type is not known yet, so the accepted forms of the link cannot be listed. Choose the type.",
		};
	}
	const { accepted, forms } = acceptedFor(types, link);
	const evidence: Evidence[] = [
		linkEvidence(facts),
		{
			label: "Form of the link",
			value: `${formNames[link.kind]}${link.service ? ` (${link.service})` : ""}`,
		},
		{
			label: `Accepted for ${types.join(", ")}`,
			value: forms.map((kind) => formNames[kind]).join("; "),
		},
	];
	if (accepted) {
		return {
			kind: "met",
			summary: `The Playable URL is ${formNames[link.kind]}, an accepted form for ${types.join(" and ")}.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary: `The Playable URL is ${formNames[link.kind]}. A ${types.join(" or ")} project links ${forms.map((kind) => formNames[kind]).join(", or ")}.`,
		evidence,
	};
});

const playNotVideo: Check = onWebLink((facts, { link }) => {
	const types = facts.types.chosen;
	if (link.kind !== "video") {
		return {
			kind: "met",
			summary: "The Playable URL is not a video.",
			evidence: [linkEvidence(facts)],
		};
	}
	const evidence = [linkEvidence(facts)];
	if (types.length === 0) {
		return {
			kind: "borderline",
			summary:
				"The Playable URL is a video. That is accepted only for some kinds of project: choose the project type to see whether it is one of them.",
			evidence,
		};
	}
	if (types.every((type) => videoAllowedTypes.includes(type))) {
		return {
			kind: "met",
			summary: `The Playable URL is a video, which the guidelines allow for ${types.join(" and ")} projects.`,
			evidence,
		};
	}
	return {
		kind: "notMet",
		summary:
			"The Playable URL is a video. For software, the link must let a reviewer try the project itself: a hosted version, a download or a store page.",
		evidence,
	};
});

export const playableLinkChecks: Record<string, Check> = {
	"PLAY-URL-VALID": playUrlValid,
	"PLAY-NOT-LOCAL": playNotLocal,
	"HOST-WEB-EPHEMERAL": hostWebEphemeral,
	"HOST-NOTEBOOK": hostNotebook,
	"PLAY-NOT-REPO": playNotRepo,
	"PLAY-FORM": playForm,
	"PLAY-NOT-VIDEO": playNotVideo,
};
