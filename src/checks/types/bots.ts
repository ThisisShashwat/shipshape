import { addressesIn } from "../../analyse/addresses.ts";
import { linksOnServices } from "../../analyse/link-services.ts";
import { treeRoles } from "../../analyse/tree.ts";
import { containsPhrase, normalise } from "../../analyse/words.ts";
import {
	discordInvite,
	selfHostHeadingWords,
	setupScriptPattern,
} from "../../catalogue/bot-words.ts";
import { serverInvites } from "../../catalogue/registry-services.ts";
import { whyText } from "../../catalogue/why-text.ts";
import type { Fact } from "../../model/fact.ts";
import type { Facts } from "../../model/facts.ts";
import type { Outcome } from "../../model/outcome.ts";
import type { Standing } from "../../model/standing.ts";
import type { UrlIds } from "../../model/url.ts";
import type { Check } from "../context.ts";
import { playableTarget, stepAside } from "../playable-url.ts";
import { question } from "../question.ts";
import { englishNote } from "../readme-language.ts";
import { list, readmeOf } from "../readme-text.ts";
import { standingOf } from "../standing-of.ts";
import { unreadable } from "../unreadable.ts";
import { describeLink } from "./registry.ts";

// BOT-INVITE

const inviteLabel = "Client id, scopes and permissions found in the link";

const clientIdFix =
	"Create the link in the Discord developer portal (OAuth2, URL generator): choose the bot scope and the permissions the bot needs.";

function discordOutcome(ids: UrlIds, href: string): Outcome {
	const { min, max } = discordInvite.clientIdDigits;
	const clientId = ids.clientId ?? "";
	const scopes = (ids.scope ?? "").split(/[\s,+]+/).filter(Boolean);
	const permissions = ids.permissions;
	const found = `client id ${clientId || "none"}; scope ${scopes.join(" ") || "none"}; permissions ${permissions ?? "none"}`;
	const evidence = [{ label: inviteLabel, value: found, url: href }];
	if (!new RegExp(`^\\d{${min},${max}}$`).test(clientId)) {
		return {
			kind: "notMet",
			summary: `The invite's client id is ${clientId === "" ? "missing" : `"${clientId}"`}, and a Discord client id is ${min} to ${max} digits. ${clientIdFix}`,
			evidence,
		};
	}
	if (permissions !== undefined && !/^\d+$/.test(permissions)) {
		return {
			kind: "notMet",
			summary: `The invite's permissions value "${permissions}" is not a whole number. ${clientIdFix}`,
			evidence,
		};
	}
	if (scopes.length === 0) {
		return question(
			"The invite has only a client id, so it uses the install settings saved in the developer portal, which shipshape cannot read. Does the link open and offer to add the bot with the right permissions?",
			[[inviteLabel, found]],
			{ at: 0, address: href },
		);
	}
	if (
		!scopes.some((scope) => discordInvite.botScopes.some((s) => s === scope))
	) {
		return {
			kind: "notMet",
			summary: `The invite's scope (${scopes.join(" ")}) has neither bot nor applications.commands, so it does not add the bot to a server. ${clientIdFix}`,
			evidence,
		};
	}
	return question(
		"Does the invite link open and offer to add the bot to a server, with the right permissions?",
		[[inviteLabel, found]],
		{ at: 0, address: href },
	);
}

function slackOutcome(ids: UrlIds, href: string): Outcome {
	const clientId = ids.clientId ?? "";
	const scope = (ids.scope ?? "").trim();
	const found = `client id ${clientId || "none"}; scope ${scope || "none"}`;
	if (!/^\d+\.\d+$/.test(clientId) || scope === "") {
		return {
			kind: "notMet",
			summary:
				"The Slack install link needs a client id (two numbers joined by a dot) and the bot scopes it asks for: copy it from the app's Manage Distribution page.",
			evidence: [{ label: inviteLabel, value: found, url: href }],
		};
	}
	return question(
		"Does the link open and offer to add the app to a workspace? An app that is not distributed can only be installed in its own workspace, so check that other workspaces can use it.",
		[[inviteLabel, found]],
		{ at: 0, address: href },
	);
}

const botInvite: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link, web } = target;
	const href = web.url.href;
	if (link.service === "discord-install") return discordOutcome(link.ids, href);
	if (link.service === "slack-install") return slackOutcome(link.ids, href);
	if (link.kind === "repo" || link.kind === "release") {
		return {
			kind: "notApplicable",
			summary:
				"The Playable URL is the code, not an invite: a bot that is not hosted is judged by BOT-SELFHOST-EXCEPTION.",
		};
	}
	return {
		kind: "notMet",
		summary: `The Playable URL is ${describeLink(link, web.host)}, not an invite link for the bot: use the Discord OAuth2 link (with the bot scope) or the Slack app's install link, so people can add the bot to their own server.`,
		evidence: [{ label: "Playable URL", value: href, url: href }],
	};
};

// BOT-TEST-SERVER

/** What Discord said about an invite, for the evidence line that names it. */
function inviteSaid(read: Fact<Standing>): string {
	if (!read.ok) return `not read (${whyText(read.why)})`;
	const { said, expires } = read.value;
	return expires === undefined ? said : `${said}; it ends on ${expires}`;
}

/** The state of an invite that was read, or `?` for one that was not asked or could not be read. */
const stateOf = (read: Fact<Standing> | undefined): string =>
	read?.ok ? read.value.state : "?";

const botTestServer: Check = ({ facts }) => {
	const target = playableTarget(facts);
	const readme = readmeOf(facts);
	const urls = [
		...(target.kind === "web" ? [target.web.url.href] : []),
		...(readme.summary?.links.map((link) => link.url) ?? []),
		...addressesIn(facts.submission.description ?? ""),
		...(facts.page?.ok ? facts.page.value.links.map((link) => link.href) : []),
	];
	const found = linksOnServices(urls, serverInvites);
	if (found.length === 0) {
		const unread = facts.readme;
		if (unread && !unread.ok && unread.why.reason !== "not-found") {
			return unreadable("The README", unread);
		}
		return {
			kind: "notMet",
			summary:
				"No invite to a test server or channel was found in the README, the description or the Playable URL: set up a small server where the bot runs, make an invite that never expires, and put it in the README.",
			evidence: [{ label: "The invite found", value: "none" }],
		};
	}
	const first = found[0]?.url ?? "";
	const reads = found.map((invite) => ({
		invite,
		read: standingOf(facts, invite.url),
	}));
	const evidence = list(
		reads.map(({ invite, read }) =>
			read === undefined
				? `${invite.label}: ${invite.url}`
				: `${invite.label}: ${invite.url} (${inviteSaid(read)})`,
		),
	);
	if (
		reads.every(({ read }) => ["missing", "closed"].includes(stateOf(read)))
	) {
		return {
			kind: "notMet",
			summary: `${found.length === 1 ? "The invite does not work" : "None of the invites works"}, so a reviewer cannot join the test server: make a new one that never expires and put it in the README.`,
			evidence: [{ label: "The invite found", value: evidence, url: first }],
		};
	}
	const live = reads.find(({ read }) => stateOf(read) === "open");
	const liveSaid = live?.read?.ok ? live.read.value.said : undefined;
	return question(
		liveSaid === undefined
			? "Does the test server or channel invite still work, and does the bot work there? (An invite can expire, which shipshape cannot see.)"
			: `The invite works (${liveSaid}). Does the bot work on that server?`,
		[["The invite found", evidence]],
		{ at: 0, address: live?.invite.url ?? first },
	);
};

// BOT-SELFHOST-EXCEPTION

function selfHostFindings(facts: Facts): string[] {
	const readme = readmeOf(facts).summary;
	const headings = (readme?.headings ?? [])
		.filter((heading) =>
			selfHostHeadingWords.some((word) =>
				containsPhrase(normalise(heading.text), word),
			),
		)
		.map((heading) => `the README section "${heading.text}"`);
	const roles = facts.tree?.ok ? treeRoles(facts.tree.value).roles : {};
	const files = [
		...(roles.dockerfile ?? []).slice(0, 1),
		...(roles.compose ?? []).slice(0, 1),
		...(roles["env-example"] ?? []).slice(0, 1),
	];
	const scripts = facts.tree?.ok
		? facts.tree.value.entries
				.filter(
					(entry) =>
						entry.type === "blob" && setupScriptPattern.test(entry.path),
				)
				.map((entry) => entry.path)
				.slice(0, 2)
		: [];
	const steps = Math.max(
		0,
		...(readme?.sections ?? [])
			.filter((section) => section.kinds.includes("setup"))
			.map((section) => section.numberedItems),
	);
	return [
		...headings,
		...files,
		...scripts.map((path) => `the setup script ${path}`),
		...(steps > 0 ? [`${steps} numbered setup steps`] : []),
	];
}

const botSelfHost: Check = ({ facts }) => {
	const target = playableTarget(facts);
	if (target.kind !== "web") return stepAside(target);
	const { link } = target;
	if (link.kind !== "repo" && link.kind !== "release") {
		return {
			kind: "notApplicable",
			summary:
				"The Playable URL is not the code or a release, so the bot is not offered as self-hosted (BOT-INVITE judges the link).",
		};
	}
	const found = selfHostFindings(facts);
	const note = englishNote(facts);
	return question(
		found.length > 0
			? "Is an outside cost (a paid service, for example) the only reason the bot is not hosted?"
			: `Is an outside cost the only reason the bot is not hosted? Nothing about self-hosting was found${note === "" ? ": add detailed steps, ideally one script." : `.${note}`}`,
		[
			[
				"Self-host files and steps found",
				found.length > 0 ? list(found, 6) : "none",
			],
		],
	);
};

export const botChecks: Record<string, Check> = {
	"BOT-INVITE": botInvite,
	"BOT-TEST-SERVER": botTestServer,
	"BOT-SELFHOST-EXCEPTION": botSelfHost,
};
