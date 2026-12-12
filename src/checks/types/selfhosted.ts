import { shellLanguages } from "../../catalogue/readme-words.ts";
import {
	cloneFirst,
	needsNoClone,
	oneCommandInstalls,
} from "../../catalogue/self-hosted-words.ts";
import { whyText } from "../../catalogue/why-text.ts";
import type { Why } from "../../model/fact.ts";
import type { Facts } from "../../model/facts.ts";
import type { Check } from "../context.ts";
import { playableTarget } from "../playable-url.ts";
import { readmeOf } from "../readme-text.ts";
import { unreadable } from "../unreadable.ts";

/** The command of a code-block line: its prompt and `sudo` taken off. */
const commandOf = (line: string): string =>
	line
		.trim()
		.replace(/^\$\s*/, "")
		.replace(/^sudo\s+/, "");

type Install = { found?: string; clones: boolean };

/**
 * What the README's shell blocks offer: the first one-command install, and whether some block
 * clones the code first. A `docker run` or `docker compose up` in a block that clones first is not
 * a one-command install: the image or the compose file is the repository's own.
 */
function readInstall(facts: Facts): Install & { note?: string } {
	const readme = readmeOf(facts);
	const blocks = (readme.summary?.codeBlocks ?? []).filter(
		(block) => block.lang === undefined || shellLanguages.includes(block.lang),
	);
	let found: string | undefined;
	let clones = false;
	for (const block of blocks) {
		const lines = block.text.split(/\r?\n/).map(commandOf).filter(Boolean);
		const blockClones = lines.some((line) => cloneFirst.test(line));
		clones ||= blockClones;
		found ??= lines.find(
			(line) =>
				oneCommandInstalls.some((pattern) => pattern.test(line)) &&
				!(blockClones && needsNoClone.some((pattern) => pattern.test(line))),
		);
	}
	return {
		...(found === undefined ? {} : { found }),
		clones,
		...(readme.missing === undefined ? {} : { note: readme.missing }),
	};
}

type Demo =
	| { kind: "none"; why: string }
	| { kind: "open"; url: string; status: number }
	/** The page answered, but this environment may not read the answer (a browser's opaque fetch). */
	| { kind: "unknown"; why: Why };

/** Whether the Playable URL is a public demo: a hosted page that answered. */
function readDemo(facts: Facts): Demo {
	const target = playableTarget(facts);
	if (target.kind !== "web") {
		return { kind: "none", why: "no Playable URL was given" };
	}
	const { link, web } = target;
	if (link.kind !== "hosted") {
		return {
			kind: "none",
			why: `the Playable URL is not a hosted page (${link.kind})`,
		};
	}
	const probe = facts.playable;
	if (probe === undefined || !probe.ok) {
		return {
			kind: "none",
			why: `the page could not be reached${probe && !probe.ok ? ` (${whyText(probe.why)})` : ""}`,
		};
	}
	if (!probe.value.readable) return { kind: "unknown", why: probe.value.why };
	return probe.value.status < 400
		? { kind: "open", url: web.url.href, status: probe.value.status }
		: { kind: "none", why: `the page answered ${probe.value.status}` };
}

const selfInstallOrDemo: Check = ({ facts }) => {
	const install = readInstall(facts);
	const demo = readDemo(facts);
	const evidence = [
		{
			label: "One-command install",
			value: install.found ?? `none${install.note ? ` (${install.note})` : ""}`,
		},
		{
			label: "Clone first",
			value: install.clones ? "the README starts with git clone" : "no",
		},
		{
			label: "Public demo",
			value:
				demo.kind === "open"
					? `${demo.url} answered ${demo.status}`
					: demo.kind === "unknown"
						? "the page answered, but this browser cannot read its status"
						: demo.why,
			...(demo.kind === "open" ? { url: demo.url } : {}),
		},
	];
	if (install.found !== undefined) {
		return {
			kind: "met",
			summary: `The README gives a one-command install: ${install.found}.`,
			evidence,
		};
	}
	if (demo.kind === "open") {
		return {
			kind: "met",
			summary:
				"The project has a public demo that answers, so a one-command install is not needed.",
			evidence,
		};
	}
	if (demo.kind === "unknown") {
		return {
			kind: "unavailable",
			why: demo.why,
			summary:
				"There is no one-command install, and whether the demo answers could not be told here: open the link to see.",
			evidence,
		};
	}
	const readme = facts.readme;
	if (readme && !readme.ok && readme.why.reason !== "not-found") {
		return unreadable("The README", readme);
	}
	return {
		kind: "notMet",
		summary: install.clones
			? "The README starts with cloning and building, and there is no public demo: offer a one-command install (a published image with docker run, an install script or a package) or host a demo."
			: "There is no one-command install in the README and no public demo: offer one of them.",
		evidence,
	};
};

export const selfHostedChecks: Record<string, Check> = {
	"SELF-INSTALL-OR-DEMO": selfInstallOrDemo,
};
